//! Comments on a share, and whether the people it was sent to approve it.
//!
//! The helpers below sit outside a `#[test]` body, where `clippy.toml`'s test
//! exemptions do not reach.
#![expect(clippy::indexing_slicing, reason = "test fixtures; see module docs")]

mod common;

use axum::http::{Method, StatusCode};
use common::{
    TestApp, expect_status,
    sharing::{answer, answer_json, call, refused, register, text},
};
use serde_json::{Value, json};

type Headers<'a> = &'a [(&'a str, &'a str)];

/// A file share of `owner` that takes comments, and the id of its file.
async fn reviewed(app: &TestApp, owner: &str) -> (String, String) {
    let made = answer(
        app,
        Method::POST,
        "/api/v1/shares?filename=poster.pdf",
        &[("cookie", owner)],
        "one",
        StatusCode::CREATED,
    )
    .await;
    let code = text(&made, "code");
    let on = answer_json(
        app,
        Method::PATCH,
        &format!("/api/v1/shares/{code}"),
        &[("cookie", owner)],
        &json!({ "reviews": true }),
        StatusCode::OK,
    )
    .await;
    assert_eq!(on["reviews"], true);
    assert_eq!(on["review"]["open_comments"], 0);
    (code, text(&made["files"][0], "id"))
}

async fn say(app: &TestApp, code: &str, who: Headers<'_>, body: &Value) -> Value {
    let uri = format!("/api/v1/shares/{code}/comments");
    answer_json(app, Method::POST, &uri, who, body, StatusCode::CREATED).await
}

async fn decide(app: &TestApp, code: &str, who: Headers<'_>, body: &Value) -> Value {
    let uri = format!("/api/v1/shares/{code}/verdict");
    answer_json(app, Method::PUT, &uri, who, body, StatusCode::OK).await
}

async fn read(app: &TestApp, code: &str, who: Headers<'_>) -> Value {
    let uri = format!("/api/v1/shares/{code}/review");
    answer(app, Method::GET, &uri, who, "", StatusCode::OK).await
}

async fn refuses(
    app: &TestApp,
    method: Method,
    uri: &str,
    who: Headers<'_>,
    body: &Value,
) -> StatusCode {
    let mut headers = who.to_vec();
    headers.push(("content-type", "application/json"));
    call(app, method, uri, &headers, body.to_string())
        .await
        .status()
}

#[tokio::test]
async fn a_visitor_points_at_a_file_and_the_owner_settles_it() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let cookie = [("cookie", owner.as_str())];
    let (code, file) = reviewed(&app, &owner).await;

    let first = say(
        &app,
        &code,
        &[],
        &json!({
            "author": "Camille", "body": "Too close\r\nto the edge",
            "file": file, "page": 2, "x": 0.25, "y": 0.75,
        }),
    )
    .await;
    let key = text(&first, "reviewer_key");
    let comment = &first["comments"][0];
    let id = text(comment, "id");
    assert_eq!(first["added"], id);
    assert_eq!(comment["body"], "Too close\nto the edge");
    assert_eq!(comment["filename"], "poster.pdf");
    assert_eq!(comment["page"], 2);
    assert_eq!(comment["x"], 0.25);
    assert_eq!(comment["mine"], true);

    let answered = say(
        &app,
        &code,
        &cookie,
        &json!({ "body": "Moved it", "parent": id }),
    )
    .await;
    assert_eq!(answered["yours"], true);
    assert_eq!(answered["comments"][1]["parent"], id);
    assert_eq!(answered["comments"][1]["author"], "owner");
    assert_eq!(answered["comments"][1]["by_owner"], true);
    assert_eq!(answered["comments"][0]["mine"], false);
    assert_eq!(answered["open_comments"], 1, "an answer is not one more");
    assert_eq!(answered.get("reviewer_key"), None);

    // With their key, and without it as somebody new
    let theirs = read(&app, &code, &[("x-reviewer-key", &key)]).await;
    assert_eq!(theirs["comments"][0]["mine"], true);
    let uri = format!("/api/v1/shares/{code}/comments/{id}");
    let settle = json!({ "resolved": true });
    assert_eq!(
        refuses(&app, Method::PATCH, &uri, &[], &settle).await,
        StatusCode::NOT_FOUND
    );
    assert_eq!(
        refuses(&app, Method::DELETE, &uri, &[], &settle).await,
        StatusCode::NOT_FOUND
    );

    let settled = answer_json(&app, Method::PATCH, &uri, &cookie, &settle, StatusCode::OK).await;
    assert_eq!(settled["comments"][0]["resolved"], true);
    assert_eq!(settled["open_comments"], 0);

    let left = answer(
        &app,
        Method::DELETE,
        &uri,
        &[("x-reviewer-key", &key)],
        "",
        StatusCode::OK,
    )
    .await;
    assert_eq!(left["comments"], json!([]), "with its answer");
}

#[tokio::test]
async fn a_verdict_is_one_per_person_and_ages_with_the_files() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let sam = register(&app, "sam").await;
    let cookie = [("cookie", owner.as_str())];
    let (code, file) = reviewed(&app, &owner).await;

    let first = decide(
        &app,
        &code,
        &[],
        &json!({ "approved": false, "author": "Camille" }),
    )
    .await;
    let key = text(&first, "reviewer_key");
    let camille = [("x-reviewer-key", key.as_str())];
    decide(
        &app,
        &code,
        &camille,
        &json!({ "approved": true, "author": "Camille" }),
    )
    .await;
    let both = decide(
        &app,
        &code,
        &[("cookie", &sam)],
        &json!({ "approved": false }),
    )
    .await;
    let verdicts = both["verdicts"].as_array().expect("verdicts");
    assert_eq!(verdicts.len(), 2, "changing one's mind is not a second one");
    let mine: Vec<_> = verdicts.iter().filter(|one| one["mine"] == true).collect();
    assert_eq!(mine.len(), 1);
    assert_eq!(mine[0]["author"], "sam");

    let uri = format!("/api/v1/shares/{code}/verdict");
    let own = refuses(
        &app,
        Method::PUT,
        &uri,
        &cookie,
        &json!({ "approved": true }),
    )
    .await;
    assert_eq!(
        own,
        StatusCode::BAD_REQUEST,
        "nobody approves their own work"
    );

    let standing = async || {
        let listed = answer(
            &app,
            Method::GET,
            "/api/v1/shares",
            &cookie,
            "",
            StatusCode::OK,
        )
        .await;
        listed["data"][0]["review"].clone()
    };
    assert_eq!(
        standing().await,
        json!({ "open_comments": 0, "approvals": 1, "changes_requested": 1 })
    );

    say(
        &app,
        &code,
        &camille,
        &json!({ "author": "Camille", "body": "Here", "file": file }),
    )
    .await;
    let replaced = format!("/api/v1/shares/{code}/files?filename=poster.pdf&replaces={file}");
    answer(
        &app,
        Method::POST,
        &replaced,
        &cookie,
        "two",
        StatusCode::CREATED,
    )
    .await;
    let after = read(&app, &code, &camille).await;
    assert_eq!(after["verdicts"][0]["outdated"], true);
    assert_eq!(after["comments"][0]["file"], Value::Null);
    assert_eq!(after["comments"][0]["filename"], "poster.pdf");
    assert_eq!(
        standing().await,
        json!({ "open_comments": 1, "approvals": 0, "changes_requested": 0 })
    );
}

#[tokio::test]
async fn a_comment_asks_for_what_opening_the_share_does() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let (code, _) = reviewed(&app, &owner).await;
    let locked = [("cookie", owner.as_str()), ("x-share-password", "4271")];
    answer_json(
        &app,
        Method::PATCH,
        &format!("/api/v1/shares/{code}"),
        &locked,
        &json!({}),
        StatusCode::OK,
    )
    .await;

    let uri = format!("/api/v1/shares/{code}/review");
    let bare = call(&app, Method::GET, &uri, &[], "").await;
    refused(bare, StatusCode::UNAUTHORIZED, "share_password_required").await;
    let word = [("x-share-password", "4271")];
    say(
        &app,
        &code,
        &word,
        &json!({ "author": "Camille", "body": "Hi" }),
    )
    .await;
    let read = read(&app, &code, &word).await;
    assert_eq!(read["open_comments"], 1);
}

#[tokio::test]
async fn what_makes_no_sense_is_refused() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let (code, file) = reviewed(&app, &owner).await;
    let uri = format!("/api/v1/shares/{code}/comments");
    for (body, status) in [
        (json!({ "body": "No name" }), StatusCode::BAD_REQUEST),
        (
            json!({ "author": "C", "body": " \n " }),
            StatusCode::BAD_REQUEST,
        ),
        (
            json!({ "author": "C", "body": "a".repeat(2001) }),
            StatusCode::BAD_REQUEST,
        ),
        (
            json!({ "author": "C", "body": "a", "x": 0.1, "y": 0.1 }),
            StatusCode::BAD_REQUEST,
        ),
        (
            json!({ "author": "C", "body": "a", "file": file, "x": 0.1 }),
            StatusCode::BAD_REQUEST,
        ),
        (
            json!({ "author": "C", "body": "a", "file": file, "page": 0 }),
            StatusCode::BAD_REQUEST,
        ),
        (
            json!({ "author": "C", "body": "a", "file": "nope" }),
            StatusCode::NOT_FOUND,
        ),
        (
            json!({ "author": "C", "body": "a", "parent": "nope" }),
            StatusCode::NOT_FOUND,
        ),
    ] {
        assert_eq!(
            refuses(&app, Method::POST, &uri, &[], &body).await,
            status,
            "{body}"
        );
    }
}

#[tokio::test]
async fn a_share_without_reviews_takes_none() {
    let app = TestApp::ready().await;
    let owner = register(&app, "owner").await;
    let cookie = [("cookie", owner.as_str())];
    let (code, _) = reviewed(&app, &owner).await;
    say(
        &app,
        &code,
        &[],
        &json!({ "author": "Camille", "body": "Kept" }),
    )
    .await;

    let share = format!("/api/v1/shares/{code}");
    let off = json!({ "reviews": false });
    let told = answer_json(&app, Method::PATCH, &share, &cookie, &off, StatusCode::OK).await;
    assert_eq!(told["review"], Value::Null);
    for who in [&cookie[..], &[]] {
        let closed = call(&app, Method::GET, &format!("{share}/review"), who, "").await;
        expect_status(closed, StatusCode::NOT_FOUND).await;
    }
    let on = json!({ "reviews": true });
    let told = answer_json(&app, Method::PATCH, &share, &cookie, &on, StatusCode::OK).await;
    assert_eq!(told["review"]["open_comments"], 1, "hidden, not lost");
}
