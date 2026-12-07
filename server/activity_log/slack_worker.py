import time
from datetime import datetime, timezone
from urllib.parse import urljoin
import requests

from .. import config
from ..models import ActivityLogRecord, USState
from ..auth.auth_helpers import UserType
from ..database import db_session
from . import activity_log
from ..sentry import configure_sentry


STATE_FLAG_EMOJIS = {
    state.value: f":flag-{state.name.lower()}:"
    for state in [
        USState.California,
        USState.Georgia,
        USState.Maryland,
        USState.Michigan,
        USState.Nevada,
        USState.Pennsylvania,
        USState.RhodeIsland,
        USState.Texas,
        USState.Virginia,
    ]
}


SLACK_POST_MESSAGE_URL = "https://slack.com/api/chat.postMessage"
SLACK_MESSAGE_TIMEOUT_SECONDS = 10

ALL_ACTIVITY_CHANNEL = "#arlo-activity"
CRITICAL_CHANNEL = "#arlo-activity-critical"
OTHER_STATES_CHANNEL = "#arlo-activity-others"
STATE_CHANNELS = {
    USState.Connecticut.value: "#arlo-activity-ct",
    USState.Georgia.value: "#arlo-activity-ga",
    USState.Maryland.value: "#arlo-activity-md",
    USState.Texas.value: "#arlo-activity-tx",
}
# Connecticut is only running test audits for now
STATES_WITHOUT_CRITICAL_ALERTS = {USState.Connecticut.value}


def is_critical(activity: activity_log.Activity) -> bool:
    if isinstance(activity, activity_log.FinalizeBatchResults):
        return activity.num_batches_with_discrepancies > 0
    return isinstance(
        activity,
        (
            activity_log.CalculateSampleSizes,
            activity_log.StartRound,
            activity_log.EndRound,
        ),
    )


def slack_channels(activity: activity_log.Activity) -> list[str]:
    if config.SLACK_CHANNEL_OVERRIDE:
        return [config.SLACK_CHANNEL_OVERRIDE]
    state_channel = STATE_CHANNELS.get(activity.base.state or "", OTHER_STATES_CHANNEL)
    critical_channels = (
        [CRITICAL_CHANNEL]
        if is_critical(activity)
        and activity.base.state not in STATES_WITHOUT_CRITICAL_ALERTS
        else []
    )
    return [ALL_ACTIVITY_CHANNEL, state_channel, *critical_channels]


def slack_message(activity: activity_log.Activity):
    base = activity.base
    org_link = urljoin(config.HTTP_ORIGIN, f"/support/orgs/{base.organization_id}")
    flag_emoji = (
        STATE_FLAG_EMOJIS.get(base.state, ":flag-us:") if base.state else ":flag-us:"
    )
    org_context = dict(
        type="mrkdwn",
        text=f"{flag_emoji} <{org_link}|{base.organization_name}>",
    )
    user_type = (
        {
            UserType.AUDIT_ADMIN: "Audit admin",
            UserType.JURISDICTION_ADMIN: "Jurisdiction admin",
            UserType.AUDIT_BOARD: "",  # We already put "Audit Board" in every audit board's name
        }[UserType(base.user_type)]
        if base.user_type
        else ""
    )
    user_name = (
        activity.audit_board_name
        if isinstance(activity, activity_log.AuditBoardSignOff)
        else base.user_key
    )
    user_context = dict(
        type="mrkdwn",
        text=(
            f":technologist: Support user {base.support_user_email} logged in as {user_type.lower()} {user_name}"
            if base.support_user_email
            else f":technologist: {user_type} {user_name}"
        ),
    )
    time_context = dict(
        type="mrkdwn",
        text=f":clock3: <!date^{int(activity.timestamp.timestamp())}^{{date_short}}, {{time_secs}}|{activity.timestamp.isoformat()}>",
    )

    audit_link = urljoin(config.HTTP_ORIGIN, f"/support/audits/{base.election_id}")
    assert base.audit_type
    audit_type = dict(
        BALLOT_POLLING="Ballot Polling",
        BALLOT_COMPARISON="Ballot Comparison",
        BATCH_COMPARISON="Batch Comparison",
        HYBRID="Hybrid",
    )[base.audit_type]
    audit_context = dict(
        type="mrkdwn",
        text=f":microscope: <{audit_link}|{base.audit_name}> ({audit_type})",
    )

    if isinstance(activity, activity_log.JurisdictionActivity):
        jurisdiction_link = urljoin(
            config.HTTP_ORIGIN, f"/support/jurisdictions/{activity.jurisdiction_id}"
        )
        jurisdiction_context = dict(
            type="mrkdwn",
            text=f":classical_building: <{jurisdiction_link}|{activity.jurisdiction_name}> ",
        )

    acting_user = base.support_user_email or base.user_key

    if isinstance(activity, activity_log.CreateAudit):
        return dict(
            text=f"{acting_user} created an audit: {base.audit_name} ({audit_type})",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*{acting_user} created an audit: <{audit_link}|{base.audit_name}>* ({audit_type})",
                    ),
                ),
                dict(
                    type="context",
                    elements=[org_context, time_context, user_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.DeleteAudit):
        return dict(
            text=f"{acting_user} deleted an audit: {base.audit_name} ({audit_type})",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*{acting_user} deleted an audit: <{audit_link}|{base.audit_name}>* ({audit_type})",
                    ),
                ),
                dict(
                    type="context",
                    elements=[org_context, time_context, user_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.StartRound):
        return dict(
            text=f"{acting_user} started round {activity.round_num}",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*{acting_user} started round {activity.round_num}*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[org_context, audit_context, time_context, user_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.EndRound):
        audit_status = (
            "audit complete"
            if activity.is_audit_complete
            else "another round is needed"
        )
        return dict(
            text=f"Round {activity.round_num} ended, {audit_status}",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*Round {activity.round_num} ended, {audit_status}*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[org_context, audit_context, time_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.FullHandTallyRequired):
        message = f"Round {activity.round_num} ended, another round is required but escalates to the size of a full hand tally"
        return dict(
            text=message,
            blocks=[
                dict(type="section", text=dict(type="mrkdwn", text=f"*{message}*")),
                dict(
                    type="context",
                    elements=[org_context, audit_context, time_context, user_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.CalculateSampleSizes):
        return dict(
            text=f"{acting_user} calculated sample sizes",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn", text=f"*{acting_user} calculated sample sizes*"
                    ),
                ),
                dict(
                    type="context",
                    elements=[org_context, audit_context, time_context, user_context],
                ),
            ],
        )

    if isinstance(activity, activity_log.UploadFile):
        file_type = dict(
            ballot_manifest="Ballot manifest",
            batch_inventory_cvrs="Batch inventory CVR",
            batch_inventory_tabulator_status="Batch inventory tabulator status",
            batch_tallies="Batch tallies",
            cvrs="CVR",
        )[activity.file_type]
        outcome = "failed" if activity.error else "succeeded"
        return dict(
            text=f"{file_type} upload {outcome} for {activity.jurisdiction_name}",
            blocks=list(
                filter(
                    lambda block: block,
                    [
                        dict(
                            type="section",
                            text=dict(
                                type="mrkdwn",
                                text=f"*{file_type} upload {outcome} for {activity.jurisdiction_name}*",
                            ),
                        ),
                        (
                            dict(
                                type="context",
                                elements=[
                                    dict(
                                        type="mrkdwn",
                                        # Truncate long error messages to avoid Slack API limits
                                        text=f":x: {activity.error[:4000]}",
                                    )
                                ],
                            )
                            if activity.error
                            else None
                        ),
                        dict(
                            type="context",
                            elements=[
                                org_context,
                                jurisdiction_context,  # ty: ignore[possibly-unresolved-reference]
                                audit_context,
                                time_context,
                                user_context,
                            ],
                        ),
                    ],
                )
            ),
        )

    if isinstance(activity, activity_log.CreateAuditBoards):
        s = "s" if activity.num_audit_boards > 1 else ""
        return dict(
            text=f"{activity.num_audit_boards} audit board{s} created for {activity.jurisdiction_name}",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*{activity.num_audit_boards} audit boards created for {activity.jurisdiction_name}*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[
                        org_context,
                        jurisdiction_context,  # ty: ignore[possibly-unresolved-reference]
                        audit_context,
                        time_context,
                        user_context,
                    ],
                ),
            ],
        )

    if isinstance(activity, activity_log.RecordResults):
        return dict(
            text=f"Results recorded for {activity.jurisdiction_name}",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*Results recorded for {activity.jurisdiction_name}*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[
                        org_context,
                        jurisdiction_context,  # ty: ignore[possibly-unresolved-reference]
                        audit_context,
                        time_context,
                        user_context,
                    ],
                ),
            ],
        )

    if isinstance(activity, activity_log.FinalizeBatchResults):
        num_to_review = activity.num_batches_with_discrepancies
        discrepancy_status = (
            "no pending discrepancies"
            if num_to_review == 0
            else "1 batch contest with a pending discrepancy"
            if num_to_review == 1
            else f"{num_to_review} batch contests with pending discrepancies"
        )
        discrepancy_emoji = ":warning:" if num_to_review > 0 else ":white_check_mark:"
        return dict(
            text=f"Finalized batch results for {activity.jurisdiction_name} ({discrepancy_status})",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*Finalized batch results for {activity.jurisdiction_name}*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[
                        dict(
                            type="mrkdwn",
                            text=f"{discrepancy_emoji} {discrepancy_status.capitalize()}",
                        )
                    ],
                ),
                dict(
                    type="context",
                    elements=[
                        org_context,
                        jurisdiction_context,  # ty: ignore[possibly-unresolved-reference]
                        audit_context,
                        time_context,
                        user_context,
                    ],
                ),
            ],
        )

    if isinstance(activity, activity_log.AuditBoardSignOff):
        return dict(
            text=f"{activity.audit_board_name} in {activity.jurisdiction_name} signed off",
            blocks=[
                dict(
                    type="section",
                    text=dict(
                        type="mrkdwn",
                        text=f"*{activity.audit_board_name} in {activity.jurisdiction_name} signed off*",
                    ),
                ),
                dict(
                    type="context",
                    elements=[
                        org_context,
                        jurisdiction_context,  # ty: ignore[possibly-unresolved-reference]
                        audit_context,
                        time_context,
                        user_context,
                    ],
                ),
            ],
        )

    raise Exception(  # pragma: no cover
        f"slack_message not implemented for activity type: {activity.__class__.__name__}"
    )


# The optional organization_id parameter makes this function thread-safe for
# testing. Each test has its own org, and we don't want tests running in
# parallel to influence each other.
def send_new_slack_notification(organization_id: str | None = None) -> None:
    if config.SLACK_BOT_TOKEN is None:
        raise Exception("Missing SLACK_BOT_TOKEN")

    record = (
        ActivityLogRecord.query.filter(ActivityLogRecord.posted_to_slack_at.is_(None))
        .filter_by(**dict(organization_id=organization_id) if organization_id else {})
        .filter(ActivityLogRecord.activity_name != "JurisdictionAdminLogin")
        .order_by(ActivityLogRecord.timestamp)
        .limit(1)
        .one_or_none()
    )
    if record:
        ActivityClass = getattr(activity_log, record.activity_name)
        activity: activity_log.Activity = ActivityClass(
            **dict(
                record.info,
                base=activity_log.ActivityBase(**record.info["base"]),
                timestamp=record.timestamp,
            )
        )  # ty: ignore[unsound-assignment]

        # Post to one channel at a time, recording each channel as we go, so
        # that if posting fails partway through we don't repost to channels
        # that already got the message.
        unposted_channels = [
            channel
            for channel in slack_channels(activity)
            if channel not in record.posted_to_slack_channels
        ]
        if unposted_channels:
            channel = unposted_channels[0]
            rv = requests.post(
                SLACK_POST_MESSAGE_URL,
                headers=dict(Authorization=f"Bearer {config.SLACK_BOT_TOKEN}"),
                json=dict(slack_message(activity), channel=channel),
                timeout=SLACK_MESSAGE_TIMEOUT_SECONDS,
            )
            if rv.status_code != 200 or not rv.json().get("ok"):
                raise Exception(
                    f"Error posting record {record.id} to {channel}:\n\n{rv.text}"
                )
            record.posted_to_slack_channels = [
                *record.posted_to_slack_channels,
                channel,
            ]

        if len(unposted_channels) <= 1:
            record.posted_to_slack_at = datetime.now(timezone.utc)


if __name__ == "__main__":  # pragma: no cover
    configure_sentry()
    # We send at most one Slack notification per second, since that's what the
    # Slack API allows.
    while True:
        send_new_slack_notification()
        # We always commit the current transaction before sleeping, otherwise
        # we will have "idle in transaction" queries that will lock the
        # database, which gets in the way of migrations.
        db_session.commit()
        time.sleep(1)
