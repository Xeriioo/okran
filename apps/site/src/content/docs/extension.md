---
title: Browser extension
description: Upload images, links and selected text to your instance from the right-click menu.
---

The extension adds "Upload to Okran" to the right-click menu. It works with Chromium browsers (Chrome, Edge, Brave) and Firefox 128 or later. It is not in the browser stores, so you load it by hand.

## Install

Download the zip for your browser from the [latest release](https://github.com/Xeriioo/okran/releases/latest) and unpack it into a folder you will keep:

- `okran-extension-chrome.zip`
- `okran-extension-firefox.zip`

In Chrome, Edge or Brave, open the extensions page (`chrome://extensions`), turn on developer mode, choose "Load unpacked" and pick the folder.

In Firefox, open `about:debugging#/runtime/this-firefox`, choose "Load Temporary Add-on" and pick `manifest.json` in the folder. The build is not signed, so Firefox removes it when it closes.

## Connect

Open the extension's settings, type your instance's address and choose "Save and connect". The browser asks you to let the extension reach that address.

If anonymous uploads are off, or to manage what you upload, choose "Sign in". It opens your instance in a new tab and creates an API key for itself once you are signed in. Your account needs permission to upload and to manage API keys. You can also paste a key you made yourself with "Use an API key instead".

Signing out of the extension does not revoke its key. Do that on your account page, under API keys.

## Upload

Right-click on a page:

- upload an image, video or audio file
- upload a linked file
- upload the selected text as a note
- share a link, or the page's address, as a short link

The toolbar popup uploads text, opens the site to upload files, and lists running uploads and your shares.

## Defaults

In the settings you choose what right-click uploads do:

- end-to-end encryption, if the instance offers it
- how long shares are kept
- burn after reading
- copy the link and show a notification when an upload finishes

Some sites serve images and videos from another domain. If a download from a page fails, turn on "Fetch media from any site", which grants the extension that extra permission. Streamed video has no file to upload.

The extension is available in English, Japanese and Chinese.
