//! What the contract shows where a handler gives no example of its own.
//!
//! An example belongs beside the field it is for, as `#[schema(example = …)]`.
//! What is here instead is what would otherwise be written fifty times over:
//! the values that mean the same everywhere (`created_at`, `limit`, `code`) and
//! the refusals, which are the same few bodies on every call.
//!
//! The reference on okran.app is made from these, and so is the first request
//! of whoever imports the document into a client, so each has to be a value the
//! server could really send or accept. The tests hold them to their types, and
//! every refusal to the status it is listed under.

#![expect(
    clippy::match_same_arms,
    clippy::too_many_lines,
    reason = "tables, read and changed one line at a time"
)]

use serde_json::{Map, Value, json};

use crate::error::{Error, ErrorCode, Tier};

/// Fills in the examples the document is missing.
pub(super) fn fill(document: &mut Value) {
    if let Some(schemas) = document
        .pointer_mut("/components/schemas")
        .and_then(Value::as_object_mut)
    {
        for (name, schema) in schemas {
            describe_fields(name, schema);
        }
    }
    let operations = document
        .get_mut("paths")
        .and_then(Value::as_object_mut)
        .into_iter()
        .flat_map(|paths| paths.values_mut())
        .filter_map(Value::as_object_mut)
        .flat_map(|operations| operations.values_mut())
        .filter_map(Value::as_object_mut);
    for operation in operations {
        let id = operation
            .get("operationId")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned();
        describe_parameters(&id, operation);
        describe_refusals(&id, operation);
    }
}

fn describe_fields(schema_name: &str, schema: &mut Value) {
    if let Some(example) = whole_example(schema_name)
        && let Some(schema) = schema.as_object_mut()
    {
        schema.insert("example".to_owned(), example);
    }
    // A flattened struct keeps its own fields beside the ones it takes in
    if let Some(parts) = schema.get_mut("allOf").and_then(Value::as_array_mut) {
        for part in parts {
            describe_fields(schema_name, part);
        }
    }
    let Some(fields) = schema.get_mut("properties").and_then(Value::as_object_mut) else {
        return;
    };
    for (name, field) in fields {
        let Some(field) = field.as_object_mut() else {
            continue;
        };
        if field.contains_key("example") || !field.contains_key("type") {
            continue;
        }
        if let Some(example) = field_example(schema_name, name).or_else(|| shared_example(name)) {
            field.insert("example".to_owned(), example);
        }
    }
}

fn describe_parameters(operation_id: &str, operation: &mut Map<String, Value>) {
    let parameters = operation
        .get_mut("parameters")
        .and_then(Value::as_array_mut)
        .into_iter()
        .flatten()
        .filter_map(Value::as_object_mut);
    for parameter in parameters {
        if parameter.contains_key("example") {
            continue;
        }
        let name = parameter
            .get("name")
            .and_then(Value::as_str)
            .unwrap_or_default();
        if let Some(example) =
            parameter_example(operation_id, name).or_else(|| shared_example(name))
        {
            parameter.insert("example".to_owned(), example);
        }
    }
}

fn describe_refusals(operation_id: &str, operation: &mut Map<String, Value>) {
    let responses = operation
        .get_mut("responses")
        .and_then(Value::as_object_mut)
        .into_iter()
        .flatten();
    for (status, response) in responses {
        let description = response
            .get("description")
            .and_then(Value::as_str)
            .unwrap_or_default()
            .to_owned();
        let Some(content) = response
            .pointer_mut("/content/application~1json")
            .and_then(Value::as_object_mut)
        else {
            continue;
        };
        let is_refusal = content
            .get("schema")
            .and_then(|schema| schema.get("$ref"))
            .and_then(Value::as_str)
            .is_some_and(|target| target.ends_with("/ErrorBody"));
        if !is_refusal || content.contains_key("example") {
            continue;
        }
        if let Some(error) = refusal(operation_id, status, &description)
            && let Ok(body) = serde_json::to_value(error.body())
        {
            content.insert("example".to_owned(), body);
        }
    }
}

/// One file of a share, as every answer about the share lists it.
fn shared_file() -> Value {
    json!({
        "id": "01K1ZQK9V8QF5S3T4M2N6P7R8S",
        "position": 0,
        "filename": "holiday.jpg",
        "size_bytes": 1_048_576,
        "added_at": "2026-12-23T09:00:00Z",
        "added_by": null,
        "contributed": false,
        "has_preview": true,
        "item": null,
        "sealed_name": null,
    })
}

/// Bodies whose fields would not make sense together, each with its own example.
///
/// Mostly the ones that change something: sending every field at once is what
/// nobody does, and some of them refuse each other.
fn whole_example(schema: &str) -> Option<Value> {
    Some(match schema {
        "CommentRequest" => json!({
            "author": "Camille",
            "body": "The logo is too close to the edge here.",
        }),
        "HealthResponse" => json!({
            "status": "ready",
            "version": "1.1.1",
            "build_rev": "ab12cd34ef56",
            "database": "sqlite",
            "uptime_seconds": 3600,
        }),
        "PatchRequestRequest" => json!({ "closed": true }),
        "PatchShareRequest" => json!({
            "title": "Q3 report, final",
            "expires_in_hours": 24,
            "max_uses": 5,
        }),
        "PatchCommentRequest" => json!({ "resolved": true }),
        "ScannerResponse" => json!({
            "enabled": true,
            "reachable": true,
            "pending": 2,
            "deferred": 0,
            "last_checked_at": "2026-12-23T09:00:00Z",
            "last_error": null,
        }),
        "PublicShareResponse" => json!({
            "code": "4GSVV6QT",
            "kind": "file",
            "unlocked": true,
            "has_password": false,
            "title": "Q3 report",
            "message": null,
            "language": null,
            "files": [shared_file()],
            "size_bytes": 1_048_576,
            "created_at": "2026-12-23T09:00:00Z",
            "expires_at": "2026-12-30T09:00:00Z",
            "uses_remaining": 3,
            "encryption": null,
            "key_salt": null,
            "sealed_details": null,
            "scanning": false,
            "contributions": false,
            "reviews": false,
            "space": false,
            "yours": false,
        }),
        "ShareResponse" => json!({
            "id": "01K1ZQK9V8QF5S3T4M2N6P7R8S",
            "code": "4GSVV6QT",
            "path": "/s/4GSVV6QT",
            "alias": null,
            "kind": "file",
            "title": "Q3 report",
            "message": null,
            "language": null,
            "files": [shared_file()],
            "size_bytes": 1_048_576,
            "created_at": "2026-12-23T09:00:00Z",
            "expires_at": "2026-12-30T09:00:00Z",
            "uses_remaining": 3,
            "use_count": 0,
            "view_count": 0,
            "copy_count": 0,
            "last_accessed_at": null,
            "has_password": false,
            "management_token": "79df06e47dfe3e777bc9612eb97124c2e28b0759e7b49e35b05bf56376045f67",
            "encryption": null,
            "key_salt": null,
            "sealed_details": null,
            "scan_state": null,
            "scan_detail": null,
            "scanning": false,
            "disabled": false,
            "private": false,
            "request": null,
            "sender_name": null,
            "review": null,
            "reviews": false,
            "contributions": false,
            "space": false,
            "added": null,
        }),
        "SettingResponse" => json!({
            "key": "share.code_length",
            "value": 10,
            "fallback": 8,
            "source": "panel",
            "editable": true,
            "refusal": null,
            "secret": false,
        }),
        "SharedFile" => shared_file(),
        "UpdateUserRequest" => json!({ "state": "disabled" }),
        "UserRolesRequest" => json!({ "role": "01K1ZQK9V8QF5S3T4M2N6P7R8S" }),
        "VerdictRequest" => json!({ "approved": true, "author": "Camille" }),
        _ => return None,
    })
}

/// Values that mean the same wherever the name appears.
fn shared_example(name: &str) -> Option<Value> {
    Some(match name {
        "id" | "file" | "added" | "owner_id" | "actor_user_id" | "target_id" | "api_token_id" => {
            json!("01K1ZQK9V8QF5S3T4M2N6P7R8S")
        }
        "code" => json!("4GSVV6QT"),
        "user_code" => json!("WDJB-MJHT"),
        "created_at" | "added_at" | "occurred_at" | "decided_at" => json!("2026-12-23T09:00:00Z"),
        "updated_at" | "last_used_at" | "last_seen_at" | "last_accessed_at" | "delivered_at" => {
            json!("2026-12-23T10:30:00Z")
        }
        "expires_at" => json!("2026-12-30T09:00:00Z"),
        "limit" => json!(20),
        "offset" => json!(0),
        "total" => json!(42),
        "size_bytes" => json!(1_048_576),
        "filename" => json!("holiday.jpg"),
        "title" => json!("Q3 report"),
        "message" => json!("See you on Saturday!"),
        "language" => json!("typescript"),
        "file_count" | "live_shares" => json!(3),
        "shares" => json!(12),
        "bytes_served" => json!(52_428_800),
        "bytes_redirected" => json!(10_485_760),
        "stored_bytes" => json!(3_145_728),
        "uses_remaining" => json!(3),
        "current_password" => json!("correct horse battery staple"),
        "new_password" | "password" => json!("a longer passphrase than before"),
        "timeout" => json!(300_000),
        "challenge" => json!("q8d7mD0l3sQx1XbC2k5o0Vj9Tt4uYw6z"),
        "key_salt" => json!("xLb0mV9sT3yQ8nR2cK7wZg"),
        "sealed_name" | "sealed_details" => {
            json!("AbQ2x9Jm5tVw8LrC0kZsYy3hNf7Pd1Ue6GoXi4Ra")
        }
        "X-Share-Password" | "X-Request-Password" => json!("swordfish"),
        "X-Share-Management-Token" | "management_token" => {
            json!("79df06e47dfe3e777bc9612eb97124c2e28b0759e7b49e35b05bf56376045f67")
        }
        "X-Share-Ticket" => {
            json!("889f1387d692465440e43db616969256c27399091536d2804476fec13a41a094")
        }
        "X-Reviewer-Key" | "reviewer_key" => {
            json!("3386bae9644e85f4d477dd47be6e304e0650c00e66331f73d5b52f2fc7499e0f")
        }
        "X-Upload-Token" => {
            json!("05f2020ca6fe6113736380381e941ab2fb78ac0f6a1c9583e1bc2bfaac589158")
        }
        "Upload-Length" | "length" => json!(26_214_400),
        "Upload-Offset" => json!(8_388_608),
        "appearance" => json!({"mode": "dark", "theme": "sepia", "accent": "rose"}),
        "deleted" => json!(["4GSVV6QT"]),
        "options" => json!({"aws_region": "us-east-1"}),
        _ => return None,
    })
}

/// Fields whose meaning depends on what they are in.
fn field_example(schema: &str, name: &str) -> Option<Value> {
    Some(match (schema, name) {
        ("AssertionResponse" | "AttestationResponse", "clientDataJSON") => {
            json!("eyJ0eXBlIjoid2ViYXV0aG4uZ2V0In0")
        }
        ("AssertionResponse", "authenticatorData") => {
            json!("SZYN5YgOjGh0NBcPZHZgW4_krrmihjLHmVzzuoMdl2MFAAAAAQ")
        }
        ("AssertionResponse", "signature") => json!("MEUCIQDx3vJ8p1n5m0Zk7Qd2"),
        ("AssertionResponse", "userHandle") | ("UserEntity", "id") => {
            json!("AZfv9ub3fbzxDmo7kL2cHg")
        }
        ("AttestationResponse", "attestationObject") => {
            json!("o2NmbXRkbm9uZWdhdHRTdG10oGhhdXRoRGF0")
        }
        ("AuthenticationCredential" | "RegistrationCredential" | "CredentialDescriptor", "id") => {
            json!("pH3dVx9sQm2nK7tB")
        }
        ("CredentialDescriptor" | "CredentialParameter", "type") => json!("public-key"),
        ("CredentialParameter", "alg") => json!(-7),
        ("AuthenticatorSelection", "residentKey" | "userVerification")
        | ("RequestOptions", "userVerification") => json!("required"),
        ("CreationOptions", "attestation") => json!("none"),
        ("RelyingPartyEntity", "id") | ("RequestOptions", "rpId") => json!("share.example.com"),
        ("RequestOptions", "allowCredentials") => json!([]),
        ("RelyingPartyEntity", "name") => json!("Okran"),
        ("AuditActor" | "UserEntity", "display_name" | "displayName") => json!("Camille Martin"),
        ("UserEntity", "name") => json!("camille"),
        ("AuditActor", "email") => json!("camille@example.com"),
        ("AuditEventResponse", "ip_address") => json!("203.0.113.7"),
        ("AuditEventResponse", "metadata") => json!({"code": "4GSVV6QT"}),
        ("AuditEventResponse", "target_type") => json!("share"),
        ("AuditEventResponse", "user_agent") => json!("okran/1.1.1"),
        ("DeliveryResponse", "attempts") => json!(1),
        ("DeliveryResponse", "last_status") => json!(200),
        ("DeviceAuthorizationResponse" | "DeviceTokenRequest", "device_code") => {
            json!("318b45f40de0d5ec01f6ab5eb9ac673c7b360e08517e3779d3e05bbff5ea925a")
        }
        ("PendingDeviceResponse", "requested_from") => json!("203.0.113.7"),
        ("DiscoveryProbeResponse", "claims_supported") => {
            json!(["sub", "email", "email_verified", "name"])
        }
        ("DiscoveryProbeResponse", "scopes_supported") => json!(["openid", "email", "profile"]),
        ("Entry", "fields") => json!({"method": "POST", "path": "/api/v1/shares", "status": 201}),
        ("Entry", "message") => json!("request finished"),
        ("ErrorBody", "message") => json!(ErrorCode::NotFound.message()),
        ("ErrorBody", "details") => json!({}),
        ("IdentityResponse", "provider") => json!("github"),
        ("ProviderResponse", "display_name") => json!("GitHub"),
        ("InviteResponse", "max_uses") => json!(5),
        ("InviteResponse", "note") => json!("For the design team"),
        ("InviteResponse", "used") => json!(1),
        ("LoginCodeRequest", "ticket") => {
            json!("8d1a93c78804919dfdeff16b9a6097eaad26f8050a239eec658b030cfec25736")
        }
        ("ManagedShareEvent", "data") => json!("{\"code\":\"4GSVV6QT\",\"scan_state\":\"clean\"}"),
        ("MfaStatusResponse", "recovery_codes_left") => json!(8),
        ("PartUrlResponse", "url") => {
            json!(
                "https://s3.example.com/okran/01K1ZQK9V8QF5S3T4M2N6P7R8S?partNumber=1&X-Amz-Signature=…"
            )
        }
        (
            "PasswordResetConfirmRequest" | "RegisterConfirmRequest" | "VerificationConfirmRequest",
            "token",
        ) => json!("979735de8ef9dcb8e3628ad8df7c0d5beee32e9f056ccc2da77efa942cefc273"),
        ("RemovedSharesResponse", "removed") => json!(12),
        ("RequestResponse", "deposit_count" | "unopened_count")
        | ("ReviewResponse" | "ReviewStanding", "open_comments")
        | ("ReviewStanding", "approvals" | "changes_requested") => json!(1),
        ("RequestResponse", "items") => json!(["Passport", "Proof of address"]),
        ("RoleRequest" | "RoleResponse", "name") => json!("Designers"),
        ("RoleRequest" | "RoleResponse", "description") => json!("Sends mock-ups to clients"),
        ("RoleRequest" | "CreateTokenRequest", "permissions") => {
            json!(["shares:create", "shares:read"])
        }
        ("RoleResponse", "members") => json!(4),
        ("ScannerResponse", "deferred") => json!(0),
        ("ScannerResponse", "pending") => json!(2),
        ("SettingResponse", "fallback") => json!(8),
        ("SettingResponse", "value") => json!(10),
        ("UpdateSettingsRequest", "changes") => json!({"share.code_length": 10}),
        ("ShareResponse", "copy_count") => json!(1),
        ("ShareResponse", "use_count") => json!(2),
        ("ShareResponse", "view_count") => json!(5),
        ("SharedFile", "position") => json!(0),
        ("SpeedUploadResponse", "run") => json!("01K1ZQK9V8QF5S3T4M2N6P7R8S"),
        ("StatsResponse", "accounts") => json!(8),
        ("StatsResponse", "administrators") => json!(1),
        ("StatsResponse", "live_invites") => json!(2),
        ("StatsResponse", "quota_bytes") => json!(10_737_418_240_u64),
        ("UpdateUserRequest", "state") => json!("disabled"),
        ("UploadResponse", "offset") => json!(0),
        ("UploadResponse", "part_size") => json!(8_388_608),
        ("UploadResponse", "token") => {
            json!("05f2020ca6fe6113736380381e941ab2fb78ac0f6a1c9583e1bc2bfaac589158")
        }
        ("CommentRequest" | "CommentResponse", "page") => json!(1),
        ("CommentRequest" | "CommentResponse", "x") => json!(0.42),
        ("CommentRequest" | "CommentResponse", "y") => json!(0.18),
        // Absent in the usual answer: a sample with a value there would mislead
        (
            "PublicShareResponse" | "ShareResponse",
            "key_salt" | "sealed_details" | "added" | "language",
        )
        | ("SharedFile", "sealed_name") => Value::Null,
        _ => return None,
    })
}

/// Parameters whose meaning depends on the call.
fn parameter_example(operation: &str, name: &str) -> Option<Value> {
    Some(match (operation, name) {
        ("callback", "code") => json!("SplxlOBeZQQYbYS6WxSbIA"),
        ("callback", "state") => json!("af0ifjsldkj"),
        ("callback", "error") => json!("access_denied"),
        ("start", "invite") => json!("K7MNX4QP"),
        ("start", "return_to") => json!("/account"),
        ("list_shares", "request") => json!("7RT2W9HD"),
        (_, "code") if operation.contains("request") => json!("7RT2W9HD"),
        ("record_recipient_event", "token") => json!("9f3kX2mQ7vT1"),
        (_, "action") => json!("share.create"),
        (_, "actor") => json!("camille"),
        ("read_logs", "cursor") => json!("2026-12-23:48213"),
        (_, "cursor") => json!("01K1ZQK9V8QF5S3T4M2N6P7R8S"),
        (_, "date") => json!("2026-12-23"),
        (_, "encryption") => json!("link"),
        (_, "from" | "since") => json!("2026-12-01T00:00:00Z"),
        (_, "to" | "until") => json!("2026-12-23T23:59:59Z"),
        (_, "include_deleted" | "received" | "space") => json!(true),
        (_, "level") => json!("warn"),
        (_, "name") => json!("cold"),
        (_, "number") => json!(1),
        (_, "outcome") => json!("failure"),
        (_, "prefix") => json!("21BD1"),
        (_, "provider") => json!("github"),
        (_, "q") => json!("timeout"),
        (_, "run") => json!("01K1ZQK9V8QF5S3T4M2N6P7R8S"),
        (_, "target_type") => json!("share"),
        _ => return None,
    })
}

/// The refusal a call most likely answers with under this status.
///
/// By operation where only the handler can tell, then by what the response is
/// described as, then what the status means everywhere.
fn refusal(operation: &str, status: &str, description: &str) -> Option<Error> {
    use ErrorCode as Code;

    let new = Error::new;
    let about = |code: Code, field: &str| Error::new(code).with_detail("field", field);
    let says = |text: &str| description.contains(text);
    Some(match (status, operation) {
        ("400", "add_comment") => about(Code::ValueEmpty, "body"),
        ("400", "add_share_file") => about(Code::ValueEmpty, "filename"),
        ("400", "add_storage_backend" | "replace_storage_backend") => new(Code::BackendUnreachable),
        ("400", "append_to_upload") => {
            new(Code::UploadChunkTooSmall).with_detail("min_bytes", 8_388_608)
        }
        ("400", "change_password" | "register") => about(Code::ValueLength, "password")
            .with_detail("min", 12)
            .with_detail("max", 1024)
            .with_detail("actual", 7),
        ("400", "complete_upload") => new(Code::UploadPartsMismatch).with_detail("expected", 4),
        ("400", "confirm_email_verification") => new(Code::VerificationLinkUnusable),
        ("400", "confirm_password_reset") => new(Code::ResetLinkUnusable),
        ("400", "confirm_registration") => new(Code::RegistrationLinkUnusable),
        ("400", "create_invite") => Error::out_of_range("uses", Some(1), None),
        ("400", "create_request") => about(Code::ValueEmpty, "title"),
        ("400", "create_role" | "update_role") => {
            new(Code::UnknownPermission).with_detail("permission", "shares:fly")
        }
        ("400", "create_share" | "update_share") => Error::out_of_range("max_uses", Some(1), None),
        ("400", "create_token" | "start_device_authorization") => about(
            Code::ValueEmpty,
            if operation == "create_token" {
                "name"
            } else {
                "client_name"
            },
        ),
        ("400", "create_upload") => Error::invalid("Upload-Length", "number")
            .with_message("`Upload-Length` must be a number of bytes"),
        ("400", "create_webhook" | "admin_create_webhook") => {
            Error::invalid("url", "not_a_url").with_message("`url` must be an http or https URL")
        }
        ("400", "decide_share") => about(Code::ValueEmpty, "author"),
        ("400", "instance_stats_history") => {
            Error::invalid("from", "not_after_to").with_message("`from` must not be after `to`")
        }
        ("400", "mail_request" | "mail_share") => about(Code::ValueEmpty, "emails"),
        ("400", "preview_settings" | "update_settings") => {
            new(Code::SettingUnknown).with_detail("key", "share.colour")
        }
        ("400", "probe_oidc_discovery") => new(Code::ProviderUnreachable),
        ("400", "put_file_preview") => new(Code::BodyEmpty),
        ("400", "pwned_range") => new(Code::InvalidHashPrefix),
        ("400", "record_recipient_event") => {
            Error::invalid("kind", "one_of").with_message("`kind` must be `opened` or `done`")
        }
        ("400", "record_share_event") => {
            Error::invalid("kind", "one_of").with_message("`kind` must be `view` or `copy`")
        }
        ("400", "redeem_device_code") => {
            new(Code::DeviceAuthorizationPending).with_detail("interval", 5)
        }
        ("400", "register_passkey") => new(Code::PasskeyInvalid),
        ("400", "rename_passkey") => about(Code::ValueLength, "name").with_detail("max", 64),
        ("400", "speed_download") => Error::out_of_range("bytes", Some(1), Some(1_073_741_824)),
        ("400", _) if says("parse") || says("number") || says("query") || says("parameter") => {
            new(Code::InvalidQuery)
        }
        ("400", _) => new(Code::InvalidBody),

        ("401", "change_password" | "delete_account" | "update_account" | "begin_totp") => {
            new(Code::CurrentPasswordIncorrect)
        }
        ("401", "create_share" | "create_upload") => new(Code::AnonymousUploadDisabled),
        ("401", "describe_request") => new(Code::RequestPasswordIncorrect),
        ("401", "describe_share" | "unlock_share") => new(Code::SharePasswordIncorrect),
        ("401", "login") => new(Code::InvalidCredentials),
        ("401", "login_code" | "confirm_totp") => new(Code::MfaCodeIncorrect),
        ("401", "sign_in_with_passkey") => new(Code::PasskeyRejected),
        ("401", _) if says("needs its password") => new(Code::SharePasswordRequired),
        ("401", _) => Error::Unauthorized,

        ("403", "redeem_device_code") => new(Code::DeviceAuthorizationDenied),
        ("403", "register" | "confirm_registration") => new(Code::RegistrationClosed),
        ("403", "unlock_share") => new(Code::FileTypeBlocked).with_detail("extension", "exe"),
        ("403", _) if says("API token") || says("bearer token") => new(Code::SessionRequired),
        ("403", _) if says("password change is due") => Error::PasswordChangeRequired,
        ("403", _) if says("address is not confirmed") => new(Code::EmailNotVerified),
        ("403", _) => Error::Forbidden,

        ("404", _) => Error::NotFound,

        ("409", "add_comment" | "decide_share") => new(Code::ReviewFull).with_detail("max", 1000),
        ("409", "add_share_file" | "create_upload" | "put_file_preview") => new(Code::ShareIsText),
        ("409", "add_storage_backend") => new(Code::BackendNameTaken),
        ("409", "append_to_upload") => {
            new(Code::UploadOffsetMismatch).with_detail("offset", 8_388_608)
        }
        ("409", "begin_totp" | "confirm_totp") => new(Code::MfaAlreadyEnabled),
        ("409", "complete_upload") => new(Code::UploadNotDirect),
        ("409", "confirm_registration" | "register") => new(Code::UsernameTaken),
        ("409", "create_request" | "create_share") => new(Code::CodeSpaceExhausted),
        ("409", "create_role" | "update_role") => new(Code::RoleNameTaken),
        ("409", "delete_role") => new(Code::BuiltinRoleImmutable),
        ("409", "delete_share_file") => new(Code::ShareLastFile),
        ("409", "mail_request" | "mail_share") => new(Code::MailDisabled),
        ("409", "register_passkey") => new(Code::PasskeyAlreadyRegistered),
        ("409", "remove_passkey" | "unlink") => new(Code::LastSignInMethod),
        ("409", "remove_storage_backend") => new(Code::BackendInUse),
        ("409", "request_email_verification") => new(Code::EmailAlreadyVerified),
        ("409", "update_account") => new(Code::EmailTaken),
        ("409", "update_settings") => new(Code::ConfirmationRequired),
        ("409", "update_share") => new(Code::AliasTaken),
        ("409", "upload_part_url") => new(Code::UploadDirectUnavailable),
        ("409", _) => new(Code::LastAdministrator),

        ("410", "create_share" | "create_upload" | "describe_request" | "mail_request") => {
            new(Code::RequestExpired)
        }
        ("410", "update_share") => new(Code::ShareContentRemoved),
        ("410", _) if says("session") => new(Code::UploadAbandoned),
        ("410", _) => new(Code::ShareExpired),

        ("413", "put_file_preview") => {
            new(Code::PayloadTooLarge).with_detail("limit_bytes", 131_072)
        }
        ("413", _) => new(Code::PayloadTooLarge).with_detail("limit_bytes", 104_857_600),
        ("415", _) => Error::UnsupportedMediaType,
        ("423", _) => Error::Scanning {
            retry_after_secs: 5,
        },
        ("429", _) => Error::TooManyRequests {
            retry_after_secs: 60,
        },
        ("503", _) => Error::Unavailable,
        ("507", _) => Error::InsufficientStorage(Tier::Account),
        _ => return None,
    })
}
