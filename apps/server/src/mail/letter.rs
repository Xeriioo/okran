//! What the server's mails say, and what they look like.
//!
//! Every letter is one [`Page`], written out twice: as plain text, and as the
//! site's panel in HTML. Both come from the same words, so neither can say
//! something the other does not. The link is always printed in full as well as
//! put behind the button: a mail with a hidden address is the shape people are
//! told to distrust.
//!
//! Nothing is loaded from anywhere, no image and no font, so opening a mail
//! tells nobody that it was opened.

use std::fmt::Write as _;

use time::OffsetDateTime;

use crate::config::{Language, SiteConfig};

/// Files named in a mail before the rest become a count.
const NAMED_FILES: usize = 8;

const MONTHS_EN: [&str; 12] = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
];

const MONTHS_FR: [&str; 12] = [
    "janvier",
    "février",
    "mars",
    "avril",
    "mai",
    "juin",
    "juillet",
    "août",
    "septembre",
    "octobre",
    "novembre",
    "décembre",
];

/// One outgoing message.
#[derive(Debug, Clone)]
pub struct Letter {
    /// Who it goes to.
    pub to: String,
    /// Who an answer goes to, when that is not the instance.
    pub reply_to: Option<String>,
    /// Subject line.
    pub subject: String,
    /// The plain text version.
    pub text: String,
    /// The same thing as HTML.
    pub html: String,
}

/// Files that arrived through a request link.
#[derive(Debug, Clone, Copy)]
pub struct Received<'a> {
    /// What had been asked for.
    pub request: &'a str,
    /// What the sender calls themselves. Nobody checked it.
    pub sender: Option<&'a str>,
    /// Each file's name and size.
    pub files: &'a [(String, u64)],
    /// Where the owner finds them.
    pub link: &'a str,
}

/// A share somebody sends by mail.
#[derive(Debug, Clone, Copy)]
pub struct Shared<'a> {
    /// The username of whoever sends it.
    pub sender: &'a str,
    /// What the share is called.
    pub title: Option<&'a str>,
    /// The words that came with it.
    pub message: Option<&'a str>,
    /// Each file's name and size. Empty for a note or a link.
    pub files: &'a [(String, u64)],
    /// Whether opening it takes a password, which the mail does not carry.
    pub has_password: bool,
    /// When it ends.
    pub expires_at: Option<OffsetDateTime>,
    /// Where it is.
    pub link: &'a str,
    /// Whether they were already sent it once.
    pub again: bool,
}

/// A request for files somebody sends by mail.
#[derive(Debug, Clone, Copy)]
pub struct Asked<'a> {
    /// The username of whoever asks.
    pub sender: &'a str,
    /// What is being asked for.
    pub title: &'a str,
    /// The words that came with it.
    pub message: Option<&'a str>,
    /// What is expected, by name.
    pub items: &'a [String],
    /// Whether answering takes a password, which the mail does not carry.
    pub has_password: bool,
    /// When it stops taking files.
    pub expires_at: OffsetDateTime,
    /// Where to answer.
    pub link: &'a str,
    /// Whether they were already sent it once.
    pub again: bool,
}

/// What people said about a share.
#[derive(Debug, Clone, Copy)]
pub struct Remarked<'a> {
    /// What the share is called.
    pub share: &'a str,
    /// Who decided, and whether they approved it.
    pub verdicts: &'a [(String, bool)],
    /// Who commented, and what they said.
    pub comments: &'a [(String, String)],
    /// Where the share is.
    pub link: &'a str,
}

/// Longest part of a comment a letter quotes, in characters.
const QUOTED: usize = 280;

/// Writes this instance's letters, in its language and under its name.
#[derive(Debug, Clone)]
pub struct Writer {
    /// What the instance calls itself.
    pub site: String,
    /// The language it writes in.
    pub language: Language,
}

/// What a letter is made of, before it is text or HTML.
#[derive(Debug, Default)]
struct Page<'a> {
    title: String,
    lead: String,
    /// Somebody's own words, line breaks included.
    message: String,
    files: Vec<(String, String)>,
    action: &'a str,
    link: &'a str,
    notes: Vec<String>,
}

impl Writer {
    /// The writer for an instance as it is configured now.
    #[must_use]
    pub fn of(site: &SiteConfig) -> Self {
        Self {
            site: site.title.clone(),
            language: site.language,
        }
    }

    /// The mail a password reset sends.
    #[must_use]
    pub fn password_reset(&self, to: &str, link: &str, minutes: u64) -> Letter {
        let site = &self.site;
        let (subject, page) = match self.language {
            Language::En => (
                format!("Reset your {site} password"),
                Page {
                    title: "Choose a new password".to_owned(),
                    lead: "Somebody asked to reset the password for this address.".to_owned(),
                    action: "Choose a password",
                    link,
                    notes: vec![
                        format!("The link works once, for {minutes} minutes."),
                        "If this was not you, ignore this mail. Your password has not changed."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
            Language::Fr => (
                format!("Réinitialiser votre mot de passe {site}"),
                Page {
                    title: "Choisir un nouveau mot de passe".to_owned(),
                    lead: "Quelqu’un a demandé à réinitialiser le mot de passe de cette adresse."
                        .to_owned(),
                    action: "Choisir un mot de passe",
                    link,
                    notes: vec![
                        format!("Le lien fonctionne une fois, pendant {minutes} minutes."),
                        "Si ce n’était pas vous, ignorez ce mail. Votre mot de passe n’a pas changé."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
        };
        self.letter(to, subject, &page)
    }

    /// The mail that proves an account can receive mail at its address.
    ///
    /// Requested by a signed-in account, but the wording still tells a reader
    /// who did not request it that ignoring it changes nothing.
    #[must_use]
    pub fn verification(&self, to: &str, link: &str, hours: u64) -> Letter {
        let site = &self.site;
        let (subject, page) = match self.language {
            Language::En => (
                format!("Confirm your address for {site}"),
                Page {
                    title: "Confirm your address".to_owned(),
                    lead: format!("Somebody signed in to {site} says that this address is theirs."),
                    action: "Confirm the address",
                    link,
                    notes: vec![
                        format!("The link works once, for {hours} hours."),
                        "If this was not you, ignore this mail. Nothing changes unless the link \
                         is opened."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
            Language::Fr => (
                format!("Confirmer votre adresse pour {site}"),
                Page {
                    title: "Confirmer votre adresse".to_owned(),
                    lead: format!(
                        "Une personne connectée à {site} indique que cette adresse est la sienne."
                    ),
                    action: "Confirmer l’adresse",
                    link,
                    notes: vec![
                        format!("Le lien fonctionne une fois, pendant {hours} heures."),
                        "Si ce n’était pas vous, ignorez ce mail. Rien ne change tant que le lien \
                         n’est pas ouvert."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
        };
        self.letter(to, subject, &page)
    }

    /// The mail that confirms a new registration.
    ///
    /// The account does not exist until this link is followed, and the wording
    /// says so. A reader who did not ask for this needs to know that ignoring
    /// it is enough, or they go looking for an account to delete.
    #[must_use]
    pub fn registration(&self, to: &str, link: &str, hours: u64) -> Letter {
        let site = &self.site;
        let (subject, page) = match self.language {
            Language::En => (
                format!("Confirm your {site} account"),
                Page {
                    title: "Finish creating your account".to_owned(),
                    lead: format!("Somebody asked for a {site} account with this address."),
                    action: "Create the account",
                    link,
                    notes: vec![
                        format!("The link works once, for {hours} hours."),
                        "If this was not you, ignore this mail. No account exists unless the \
                         link is opened."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
            Language::Fr => (
                format!("Confirmer votre compte {site}"),
                Page {
                    title: "Terminer la création de votre compte".to_owned(),
                    lead: format!("Quelqu’un a demandé un compte {site} avec cette adresse."),
                    action: "Créer le compte",
                    link,
                    notes: vec![
                        format!("Le lien fonctionne une fois, pendant {hours} heures."),
                        "Si ce n’était pas vous, ignorez ce mail. Aucun compte n’existe tant que \
                         le lien n’est pas ouvert."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
        };
        self.letter(to, subject, &page)
    }

    /// The mail sent when the address already has an account.
    ///
    /// # Why this is sent at all
    ///
    /// So that registration can answer the same way whichever it is. Telling
    /// the caller "that address is taken" turns the form into a way of asking
    /// who has an account here, answerable by anyone.
    ///
    /// # Why it mentions somebody checking
    ///
    /// One of these is noise: a person mistyping, or forgetting they had signed
    /// up. Several is a signal, and the account holder is the only one in a
    /// position to notice the difference.
    #[must_use]
    pub fn already_registered(&self, to: &str, link: &str) -> Letter {
        let site = &self.site;
        let (subject, page) = match self.language {
            Language::En => (
                "Someone tried to register with your address".to_owned(),
                Page {
                    title: "You already have an account".to_owned(),
                    lead: format!(
                        "Somebody tried to create a {site} account with this address. Nothing \
                         was created or changed."
                    ),
                    action: "Set a new password",
                    link,
                    notes: vec![
                        "If it was you and you forgot the password, set a new one with the link."
                            .to_owned(),
                        "If it was not you, somebody may be checking whether you have an account \
                         here. They were not told. Once is probably a mistake; several times is \
                         worth knowing about."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
            Language::Fr => (
                "Quelqu’un a voulu s’inscrire avec votre adresse".to_owned(),
                Page {
                    title: "Vous avez déjà un compte".to_owned(),
                    lead: format!(
                        "Quelqu’un a voulu créer un compte {site} avec cette adresse. Rien n’a \
                         été créé ni modifié."
                    ),
                    action: "Choisir un nouveau mot de passe",
                    link,
                    notes: vec![
                        "Si c’était vous et que le mot de passe est oublié, le lien permet d’en \
                         choisir un autre."
                            .to_owned(),
                        "Si ce n’était pas vous, quelqu’un cherche peut-être à savoir si vous avez \
                         un compte ici. Cela ne lui a pas été dit. Une fois, c’est sans doute une \
                         erreur ; plusieurs fois, c’est bon à savoir."
                            .to_owned(),
                    ],
                    ..Page::default()
                },
            ),
        };
        self.letter(to, subject, &page)
    }

    /// The mail that says files arrived through a request link.
    #[must_use]
    pub fn received(&self, to: &str, received: Received<'_>) -> Letter {
        let Received {
            request,
            sender,
            files,
            link,
        } = received;
        let count = files.len();
        let title = match (self.language, sender, count) {
            (Language::En, Some(name), 1) => format!("{name} sent you a file"),
            (Language::En, Some(name), _) => format!("{name} sent you {count} files"),
            (Language::En, None, 1) => "You received a file".to_owned(),
            (Language::En, None, _) => format!("You received {count} files"),
            (Language::Fr, Some(name), 1) => format!("{name} vous a envoyé un fichier"),
            (Language::Fr, Some(name), _) => format!("{name} vous a envoyé {count} fichiers"),
            (Language::Fr, None, 1) => "Vous avez reçu un fichier".to_owned(),
            (Language::Fr, None, _) => format!("Vous avez reçu {count} fichiers"),
        };
        let listed = self.named(files);
        let page = Page {
            title,
            lead: request.to_owned(),
            message: String::new(),
            files: listed,
            action: match self.language {
                Language::En => "See the files",
                Language::Fr => "Voir les fichiers",
            },
            link,
            notes: vec![
                match self.language {
                    Language::En => {
                        "Only you can open them. Close the link to stop receiving files."
                    }
                    Language::Fr => {
                        "Vous seul pouvez les ouvrir. Fermez le lien pour ne plus rien recevoir."
                    }
                }
                .to_owned(),
            ],
        };
        let subject = match self.language {
            Language::En => format!("{}: {request}", page.title),
            Language::Fr => format!("{} : {request}", page.title),
        };
        self.letter(to, subject, &page)
    }

    /// The mail that says what people think of a share.
    #[must_use]
    pub fn reviewed(&self, to: &str, remarked: Remarked<'_>) -> Letter {
        let Remarked {
            share,
            verdicts,
            comments,
            link,
        } = remarked;
        // A verdict is what the owner waits for, so it is what the subject
        // says. One mail rarely holds two; the rest are listed under it.
        let title = match (self.language, verdicts.last(), comments) {
            (Language::En, Some((who, true)), _) => format!("{who} approved your share"),
            (Language::En, Some((who, false)), _) => format!("{who} asks for a change"),
            (Language::En, None, [(who, _)]) => format!("{who} left a comment"),
            (Language::En, None, many) => format!("{} new comments", many.len()),
            (Language::Fr, Some((who, true)), _) => format!("{who} a validé votre partage"),
            (Language::Fr, Some((who, false)), _) => format!("{who} demande une correction"),
            (Language::Fr, None, [(who, _)]) => format!("{who} a laissé un commentaire"),
            (Language::Fr, None, many) => format!("{} nouveaux commentaires", many.len()),
        };
        let earlier = verdicts.iter().rev().skip(1).rev();
        let mut listed: Vec<(String, String)> = earlier
            .map(|(who, approved)| {
                let said = match (self.language, approved) {
                    (Language::En, true) => "approved",
                    (Language::En, false) => "asks for a change",
                    (Language::Fr, true) => "a validé",
                    (Language::Fr, false) => "demande une correction",
                };
                (who.clone(), said.to_owned())
            })
            .collect();
        let quoted = comments.iter().take(NAMED_FILES);
        listed.extend(
            quoted.map(|(who, body)| (format!("{who}: {}", shortened(body)), String::new())),
        );
        let more = comments.len().saturating_sub(NAMED_FILES);
        if more > 0 {
            let rest = match self.language {
                Language::En => format!("{more} more"),
                Language::Fr => format!("{more} de plus"),
            };
            listed.push((rest, String::new()));
        }
        let page = Page {
            title,
            lead: share.to_owned(),
            message: String::new(),
            files: listed,
            action: match self.language {
                Language::En => "Open the share",
                Language::Fr => "Ouvrir le partage",
            },
            link,
            notes: Vec::new(),
        };
        let subject = match self.language {
            Language::En => format!("{}: {share}", page.title),
            Language::Fr => format!("{} : {share}", page.title),
        };
        self.letter(to, subject, &page)
    }

    /// Bytes as the site writes them, with the language's own units.
    fn size(&self, bytes: u64) -> String {
        let units = match self.language {
            Language::En => ["B", "KB", "MB", "GB", "TB"],
            Language::Fr => ["o", "Ko", "Mo", "Go", "To"],
        };
        let mut scale = 1_u64;
        let mut last = "";
        for unit in units {
            last = unit;
            if bytes < scale.saturating_mul(1024) {
                break;
            }
            if unit != "TB" && unit != "To" {
                scale = scale.saturating_mul(1024);
            }
        }
        if scale == 1 {
            return format!("{bytes} {last}");
        }
        let whole = bytes / scale;
        let tenth = (bytes % scale).saturating_mul(10) / scale;
        let point = match self.language {
            Language::En => '.',
            Language::Fr => ',',
        };
        format!("{whole}{point}{tenth} {last}")
    }

    /// The mail that brings somebody a share.
    #[must_use]
    pub fn shared(&self, to: &str, shared: Shared<'_>) -> Letter {
        let Shared { sender, files, .. } = shared;
        let what = match (self.language, files.len()) {
            (Language::En, 0) => format!("{sender} shared something with you"),
            (Language::En, 1) => format!("{sender} shared a file with you"),
            (Language::En, count) => format!("{sender} shared {count} files with you"),
            (Language::Fr, 0) => format!("{sender} partage quelque chose avec vous"),
            (Language::Fr, 1) => format!("{sender} partage un fichier avec vous"),
            (Language::Fr, count) => format!("{sender} partage {count} fichiers avec vous"),
        };
        let mut notes = Vec::new();
        if shared.has_password {
            notes.push(self.password_note(sender));
        }
        if let Some(at) = shared.expires_at {
            let day = self.day(at);
            notes.push(match self.language {
                Language::En => format!("The link works until {day}."),
                Language::Fr => format!("Le lien fonctionne jusqu’au {day}."),
            });
        }
        let page = Page {
            title: what,
            lead: shared.title.unwrap_or_default().to_owned(),
            message: shared.message.unwrap_or_default().to_owned(),
            files: self.named(files),
            action: match self.language {
                Language::En => "Open",
                Language::Fr => "Ouvrir",
            },
            link: shared.link,
            notes,
        };
        let subject = self.subject(&page.title, shared.title, shared.again);
        self.letter(to, subject, &page)
    }

    /// The mail that asks somebody for files.
    #[must_use]
    pub fn asked(&self, to: &str, asked: Asked<'_>) -> Letter {
        let Asked { sender, .. } = asked;
        let day = self.day(asked.expires_at);
        let mut notes = Vec::new();
        if asked.has_password {
            notes.push(self.password_note(sender));
        }
        notes.push(match self.language {
            Language::En => {
                format!("You need no account. Files are taken until {day}, and only {sender} can open them.")
            }
            Language::Fr => {
                format!("Aucun compte n’est nécessaire. Les fichiers sont acceptés jusqu’au {day} et ne seront visibles que par {sender}.")
            }
        });
        let page = Page {
            title: match self.language {
                Language::En => format!("{sender} is asking you for files"),
                Language::Fr => format!("{sender} vous demande des fichiers"),
            },
            lead: asked.title.to_owned(),
            message: asked.message.unwrap_or_default().to_owned(),
            files: asked
                .items
                .iter()
                .map(|item| (item.clone(), String::new()))
                .collect(),
            action: match self.language {
                Language::En => "Send files",
                Language::Fr => "Envoyer des fichiers",
            },
            link: asked.link,
            notes,
        };
        let subject = self.subject(&page.title, Some(asked.title), asked.again);
        self.letter(to, subject, &page)
    }

    /// What it is about, then what it is called, as in "camille shared a file
    /// with you: Contract".
    fn subject(&self, what: &str, called: Option<&str>, again: bool) -> String {
        let subject = match (self.language, called) {
            (_, None) => what.to_owned(),
            (Language::En, Some(called)) => format!("{what}: {called}"),
            (Language::Fr, Some(called)) => format!("{what} : {called}"),
        };
        match (again, self.language) {
            (false, _) => subject,
            (true, Language::En) => format!("Reminder: {subject}"),
            (true, Language::Fr) => format!("Rappel : {subject}"),
        }
    }

    fn password_note(&self, sender: &str) -> String {
        match self.language {
            Language::En => format!("It asks for a password. {sender} has it."),
            Language::Fr => format!("Un mot de passe sera demandé. {sender} vous le donnera."),
        }
    }

    /// A day, as somebody reading the mail says it. In UTC, which is why there
    /// is no hour: the reader's own is not known here.
    fn day(&self, at: OffsetDateTime) -> String {
        let month = usize::from(u8::from(at.month())).saturating_sub(1);
        let names = match self.language {
            Language::En => MONTHS_EN,
            Language::Fr => MONTHS_FR,
        };
        let month = names.get(month).copied().unwrap_or_default();
        let day = match (self.language, at.day()) {
            (Language::Fr, 1) => "1er".to_owned(),
            (_, day) => day.to_string(),
        };
        format!("{day} {month} {}", at.year())
    }

    /// The first files by name, and the rest as a count.
    fn named(&self, files: &[(String, u64)]) -> Vec<(String, String)> {
        let mut listed: Vec<_> = files
            .iter()
            .take(NAMED_FILES)
            .map(|(name, bytes)| (name.clone(), self.size(*bytes)))
            .collect();
        let more = files.len().saturating_sub(NAMED_FILES);
        if more > 0 {
            let rest = match self.language {
                Language::En => format!("{more} more"),
                Language::Fr => format!("{more} de plus"),
            };
            listed.push((rest, String::new()));
        }
        listed
    }

    fn letter(&self, to: &str, subject: String, page: &Page<'_>) -> Letter {
        Letter {
            to: to.to_owned(),
            reply_to: None,
            subject,
            text: self.text(page),
            html: self.html(page),
        }
    }

    fn text(&self, page: &Page<'_>) -> String {
        let mut out = String::new();
        for part in [&page.title, &page.lead, &page.message] {
            if !part.is_empty() {
                // Writing to a `String` cannot fail
                let _ = write!(out, "{part}\n\n");
            }
        }
        for (name, size) in &page.files {
            let _ = writeln!(out, "  {}", format!("{name}  {size}").trim_end());
        }
        if !page.files.is_empty() {
            out.push('\n');
        }
        let _ = write!(out, "{}:\n{}\n", page.action, page.link);
        for note in &page.notes {
            let _ = write!(out, "\n{note}\n");
        }
        let _ = write!(out, "\n-- \n{}\n", self.site);
        out
    }

    /// The site's panel: a raised layer with what it is about, and under it
    /// what to do. Tables and inline styles, because mail clients drop the
    /// rest; the `<style>` only adds the dark colours for those that keep it.
    fn html(&self, page: &Page<'_>) -> String {
        let mut files = String::new();
        for (name, size) in &page.files {
            let _ = write!(
                files,
                r#"<tr><td class="fg" style="padding:7px 0;font-size:14px;color:#1b1b1b;word-break:break-word">{}</td><td class="muted" align="right" style="padding:7px 0 7px 16px;font-size:13px;color:#6b6b6b;white-space:nowrap">{}</td></tr>"#,
                escaped(name),
                escaped(size)
            );
        }
        if !files.is_empty() {
            files = format!(
                r#"<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin-top:16px">{files}</table>"#
            );
        }
        let message = if page.message.is_empty() {
            String::new()
        } else {
            format!(
                r#"<p class="fg" style="margin:14px 0 0;font-size:14px;line-height:1.5;color:#1b1b1b;white-space:pre-line;word-break:break-word">{}</p>"#,
                escaped(&page.message)
            )
        };
        let notes = page.notes.iter().fold(String::new(), |mut out, note| {
            let _ = write!(
                out,
                r#"<p class="muted" style="margin:14px 0 0;font-size:13px;line-height:1.5;color:#6b6b6b">{}</p>"#,
                escaped(note)
            );
            out
        });
        TEMPLATE
            .replace("{{lang}}", self.language.as_str())
            .replace("{{files}}", &files)
            .replace("{{notes}}", &notes)
            .replace("{{message}}", &message)
            // What somebody typed goes in last, so a placeholder in it stays text
            .replace("{{action}}", page.action)
            .replace("{{link}}", &escaped(page.link))
            .replace("{{site}}", &escaped(&self.site))
            .replace("{{lead}}", &escaped(&page.lead))
            .replace("{{title}}", &escaped(&page.title))
    }
}

const TEMPLATE: &str = include_str!("letter.html");

/// Text made safe inside HTML, attributes included.
///
/// Braces too, so nothing typed by a stranger is taken for a placeholder.
fn escaped(text: &str) -> String {
    let mut out = String::with_capacity(text.len());
    for character in text.chars() {
        match character {
            '&' => out.push_str("&amp;"),
            '<' => out.push_str("&lt;"),
            '>' => out.push_str("&gt;"),
            '"' => out.push_str("&quot;"),
            '\'' => out.push_str("&#39;"),
            '{' => out.push_str("&#123;"),
            '}' => out.push_str("&#125;"),
            other => out.push(other),
        }
    }
    out
}

/// A comment on one line, cut where it gets long.
fn shortened(body: &str) -> String {
    let line = body.split_whitespace().collect::<Vec<_>>().join(" ");
    if line.chars().count() <= QUOTED {
        return line;
    }
    let mut cut: String = line.chars().take(QUOTED).collect();
    cut.push('…');
    cut
}

#[cfg(test)]
mod tests {
    use super::*;

    fn writer(language: Language) -> Writer {
        Writer {
            site: "Tessera".to_owned(),
            language,
        }
    }

    #[test]
    fn both_versions_carry_the_link() {
        let link = "https://share.example/reset-password?token=abc&x=1";
        for language in [Language::En, Language::Fr] {
            let writer = writer(language);
            for letter in [
                writer.password_reset("a@example.com", link, 30),
                writer.verification("a@example.com", link, 24),
                writer.registration("a@example.com", link, 24),
                writer.already_registered("a@example.com", link),
            ] {
                assert!(letter.text.contains(link), "{}", letter.text);
                let shown = link.replace('&', "&amp;");
                assert!(letter.html.contains(&format!("href=\"{shown}\"")));
                assert!(!letter.html.contains("{{"), "{}", letter.html);
            }
        }
    }

    /// The name, the title and the file names all come from a stranger.
    #[test]
    fn what_a_sender_typed_stays_text() {
        let files = [("<img src=x>{{link}}.txt".to_owned(), 12)];
        let letter = writer(Language::En).received(
            "a@example.com",
            Received {
                request: "Photos & \"more\"",
                sender: Some("<script>alert(1)</script>"),
                files: &files,
                link: "https://share.example/received?request=AB",
            },
        );
        assert!(!letter.html.contains("<script>"));
        assert!(!letter.html.contains("<img"));
        assert!(letter.html.contains("&#123;&#123;link&#125;&#125;"));
        assert!(letter.html.contains("Photos &amp; &quot;more&quot;"));
    }

    #[test]
    fn a_link_sent_by_mail_says_who_what_and_until_when() {
        let files = [("contract.pdf".to_owned(), 2048)];
        let shared = Shared {
            sender: "camille",
            title: Some("Contract"),
            message: Some("Two lines,\n<b>one</b> bold"),
            files: &files,
            has_password: true,
            expires_at: Some(time::macros::datetime!(2027-01-01 10:00 UTC)),
            link: "https://share.example/s/AB12?to=t",
            again: false,
        };
        let letter = writer(Language::Fr).shared("a@example.com", shared);
        assert_eq!(
            letter.subject,
            "camille partage un fichier avec vous : Contract"
        );
        assert!(letter.text.contains("Two lines,\n<b>one</b> bold"));
        assert!(!letter.html.contains("<b>one"));
        assert!(letter.text.contains("jusqu’au 1er janvier 2027"));
        assert!(letter.text.contains("mot de passe"));
        assert!(!letter.html.contains("{{"), "{}", letter.html);

        let again = writer(Language::En).shared(
            "a@example.com",
            Shared {
                again: true,
                ..shared
            },
        );
        assert!(again.subject.starts_with("Reminder: camille shared a file"));
    }

    #[test]
    fn a_request_sent_by_mail_lists_what_is_expected() {
        let items = ["Passport".to_owned(), "Proof of address".to_owned()];
        let letter = writer(Language::En).asked(
            "a@example.com",
            Asked {
                sender: "camille",
                title: "Your file",
                message: None,
                items: &items,
                has_password: false,
                expires_at: time::macros::datetime!(2026-12-31 10:00 UTC),
                link: "https://share.example/r/AB12?to=t",
                again: false,
            },
        );
        assert_eq!(letter.subject, "camille is asking you for files: Your file");
        assert!(letter.text.contains("  Proof of address"));
        assert!(letter.text.contains("until 31 December 2026"));
        assert!(!letter.text.contains("password"));
    }

    #[test]
    fn a_review_leads_with_the_verdict_and_quotes_the_comments() {
        let comments = [
            (
                "Camille".to_owned(),
                "Too close\nto the <b>edge</b>".to_owned(),
            ),
            ("Sam".to_owned(), "a".repeat(QUOTED + 20)),
        ];
        let remarked = Remarked {
            share: "Poster",
            verdicts: &[("Sam".to_owned(), true), ("Camille".to_owned(), false)],
            comments: &comments,
            link: "https://share.example/s/AB12",
        };
        let letter = writer(Language::En).reviewed("a@example.com", remarked);
        assert_eq!(letter.subject, "Camille asks for a change: Poster");
        assert!(letter.text.contains("  Sam  approved"), "{}", letter.text);
        assert!(letter.text.contains("Camille: Too close to the"));
        assert!(letter.text.contains("a…"), "cut where it gets long");
        assert!(!letter.html.contains("<b>edge"));
        assert!(!letter.html.contains("{{"), "{}", letter.html);

        let only_words = Remarked {
            verdicts: &[],
            ..remarked
        };
        let letter = writer(Language::Fr).reviewed("a@example.com", only_words);
        assert_eq!(letter.subject, "2 nouveaux commentaires : Poster");
    }

    #[test]
    fn a_long_delivery_ends_in_a_count() {
        let files: Vec<_> = (0..11).map(|n| (format!("{n}.jpg"), 2048)).collect();
        let letter = writer(Language::Fr).received(
            "a@example.com",
            Received {
                request: "Photos",
                sender: Some("Camille"),
                files: &files,
                link: "https://share.example/received",
            },
        );
        assert_eq!(letter.subject, "Camille vous a envoyé 11 fichiers : Photos");
        assert!(letter.text.contains("7.jpg  2,0 Ko"));
        assert!(!letter.text.contains("8.jpg"));
        assert!(letter.text.contains("3 de plus"));
    }

    #[test]
    fn sizes_read_as_on_the_site() {
        let writer = writer(Language::En);
        for (bytes, said) in [
            (0, "0 B"),
            (1023, "1023 B"),
            (1536, "1.5 KB"),
            (4_404_019, "4.1 MB"),
            (3_221_225_472, "3.0 GB"),
            (2_251_799_813_685_248, "2048.0 TB"),
        ] {
            assert_eq!(writer.size(bytes), said);
        }
    }
}
