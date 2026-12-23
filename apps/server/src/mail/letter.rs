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

use crate::config::{Language, SiteConfig};

/// Files named in a mail before the rest become a count.
const NAMED_FILES: usize = 8;

/// One outgoing message.
#[derive(Debug, Clone)]
pub struct Letter {
    /// Who it goes to.
    pub to: String,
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
        let mut listed: Vec<_> = files
            .iter()
            .take(NAMED_FILES)
            .map(|(name, bytes)| (name.clone(), self.size(*bytes)))
            .collect();
        let more = count.saturating_sub(NAMED_FILES);
        if more > 0 {
            let rest = match self.language {
                Language::En => format!("{more} more"),
                Language::Fr => format!("{more} de plus"),
            };
            listed.push((rest, String::new()));
        }
        let page = Page {
            title,
            lead: request.to_owned(),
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

    fn letter(&self, to: &str, subject: String, page: &Page<'_>) -> Letter {
        Letter {
            to: to.to_owned(),
            subject,
            text: self.text(page),
            html: self.html(page),
        }
    }

    fn text(&self, page: &Page<'_>) -> String {
        let mut out = format!("{}\n\n{}\n\n", page.title, page.lead);
        for (name, size) in &page.files {
            // Writing to a `String` cannot fail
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
