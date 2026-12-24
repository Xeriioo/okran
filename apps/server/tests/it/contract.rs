//! Contract tests for the generated OpenAPI document.
//!
//! Two distinct guarantees:
//!
//! 1. The snapshot catches *accidental* contract changes. Review the diff and run `cargo insta
//!    accept` when the change was intended.
//! 2. The drift check catches a contract change that was intended but never written back to
//!    `openapi.json`, the file every client generates from. CI runs the same comparison.

use std::path::PathBuf;

/// `openapi.json` lives at the repository root, two levels above this crate.
fn committed_contract_path() -> PathBuf {
    PathBuf::from(env!("CARGO_MANIFEST_DIR")).join("../../openapi.json")
}

#[test]
fn openapi_document_matches_its_snapshot() {
    // `openapi_json()`, not `openapi()`. The repaired document is the one
    // that ships, and a snapshot of anything else would pass while the artefact
    // changed underneath it.
    let document = okran_server::api::openapi_json();
    // The release version is not part of the contract; every release would
    // otherwise rewrite the snapshot.
    insta::assert_json_snapshot!("openapi", document, { ".info.version" => "[version]" });
}

#[test]
fn committed_openapi_json_is_up_to_date() {
    let path = committed_contract_path();
    let committed = std::fs::read_to_string(&path).unwrap_or_else(|error| {
        panic!(
            "could not read {}: {error}\nregenerate it with `cargo run --bin okran-openapi`",
            path.display()
        )
    });

    // Exactly what `okran-openapi` writes, so that "up to date" means the file
    // and the binary agree instead of merely resembling each other.
    let generated = format!(
        "{}\n",
        serde_json::to_string_pretty(&okran_server::api::openapi_json())
            .expect("serialise the contract")
    );

    assert_eq!(
        committed.replace("\r\n", "\n"),
        generated,
        "{} is stale — regenerate it with `cargo run --bin okran-openapi`",
        path.display()
    );
}

#[test]
fn health_is_described_with_both_outcomes() {
    let document = okran_server::api::openapi();
    let health = document
        .paths
        .paths
        .get("/health")
        .and_then(|item| item.get.as_ref())
        .expect("/health must be in the contract");

    assert!(health.responses.responses.contains_key("200"));
    assert!(health.responses.responses.contains_key("503"));
}

/// The types a schema or a parameter says a value may have.
fn types(schema: &serde_json::Value) -> Vec<&str> {
    match &schema["type"] {
        serde_json::Value::String(one) => vec![one],
        serde_json::Value::Array(several) => several
            .iter()
            .filter_map(serde_json::Value::as_str)
            .collect(),
        _ => Vec::new(),
    }
}

/// Whether an example is something its type allows.
fn fits(example: &serde_json::Value, types: &[&str]) -> bool {
    use serde_json::Value;
    types.is_empty()
        || types.iter().any(|name| match *name {
            "null" => example.is_null(),
            "boolean" => example.is_boolean(),
            "integer" => example.is_i64() || example.is_u64(),
            "number" => example.is_number(),
            "string" => example.is_string(),
            "array" => example.is_array(),
            // `Object` is also how a value of any type is declared
            "object" => !matches!(example, Value::Null),
            _ => false,
        })
}

#[test]
fn every_value_has_an_example_of_its_type() {
    let document = okran_server::api::openapi_json();
    let mut wrong = Vec::new();
    let mut check = |place: String, holder: &serde_json::Value, schema: &serde_json::Value| {
        let types = types(schema);
        let example = holder.get("example").or_else(|| schema.get("example"));
        // Nothing to say for a switch, a list of other schemas, or a value
        // that is most often absent.
        let obvious = types.is_empty()
            || ["boolean", "array", "null"]
                .iter()
                .any(|name| types.contains(name))
            || schema.get("enum").is_some();
        match example {
            Some(example) if !fits(example, &types) => {
                wrong.push(format!("{place}: {example} is not {types:?}"));
            }
            None if !obvious => wrong.push(format!("{place}: no example")),
            _ => {}
        }
    };
    let schemas = document["components"]["schemas"]
        .as_object()
        .expect("schemas");
    for (name, schema) in schemas {
        let parts = schema["allOf"].as_array();
        for part in std::iter::once(schema).chain(parts.into_iter().flatten()) {
            for (field, value) in part["properties"].as_object().into_iter().flatten() {
                check(format!("{name}.{field}"), value, value);
            }
        }
    }
    for operations in document["paths"].as_object().expect("paths").values() {
        for operation in operations.as_object().expect("operations").values() {
            for parameter in operation["parameters"].as_array().into_iter().flatten() {
                let place = format!("{} {}", operation["operationId"], parameter["name"]);
                check(place, parameter, &parameter["schema"]);
            }
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}

#[test]
fn whole_examples_have_the_fields_of_their_schema() {
    let document = okran_server::api::openapi_json();
    let mut wrong = Vec::new();
    let schemas = document["components"]["schemas"]
        .as_object()
        .expect("schemas");
    for (name, schema) in schemas {
        if let (Some(example), Some(fields)) = (
            schema["example"].as_object(),
            schema["properties"].as_object(),
        ) {
            for field in example.keys().filter(|key| !fields.contains_key(*key)) {
                wrong.push(format!(
                    "{name}: the example has {field}, the schema has not"
                ));
            }
            for field in schema["required"].as_array().into_iter().flatten() {
                if !example.contains_key(field.as_str().unwrap_or_default()) {
                    wrong.push(format!("{name}: the example lacks {field}"));
                }
            }
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}

#[test]
fn every_refusal_shows_a_body_of_its_status() {
    let document = okran_server::api::openapi_json();
    let mut wrong = Vec::new();
    for operations in document["paths"].as_object().expect("paths").values() {
        for operation in operations.as_object().expect("operations").values() {
            for (status, response) in operation["responses"].as_object().expect("responses") {
                let content = &response["content"]["application/json"];
                if content["schema"]["$ref"] != "#/components/schemas/ErrorBody" {
                    continue;
                }
                let code: Option<okran_server::error::ErrorCode> =
                    serde_json::from_value(content["example"]["code"].clone()).ok();
                if code.map(|code| code.status().as_u16().to_string()).as_ref() != Some(status) {
                    wrong.push(format!("{} {status}: {code:?}", operation["operationId"]));
                }
            }
        }
    }
    assert!(wrong.is_empty(), "{}", wrong.join("\n"));
}
