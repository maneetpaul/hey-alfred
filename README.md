# Hey Alfred

An unofficial [HEY](https://www.hey.com) workflow for [Alfred](https://www.alfredapp.com). See your unread Imbox, Reply Later and Set Aside, sort emails with single keys, and search your mail, without opening HEY.

![The Hey Alfred window listing unread emails, with the triage keys along the bottom](images/window.png)

*The emails in the picture are made up.*

## What you need

- A HEY account.
- **Alfred 6** with the **[Powerpack](https://www.alfredapp.com/powerpack/)**, Alfred's paid upgrade. Workflows need the Powerpack, and the window needs Alfred 6.
- **[HEY's command-line tool](https://github.com/basecamp/hey-cli)**, `hey`, version 1.8.1 or newer.

## Install

1. Install HEY's command-line tool. In Terminal, with [Homebrew](https://brew.sh):

   ```bash
   brew install --cask basecamp/tap/hey
   ```

   No Homebrew? HEY lists [other ways to install it](https://github.com/basecamp/hey-cli/blob/main/docs/install.md). Don't use plain `brew install hey`: that's a different tool with the same name.

2. Sign in. This opens your browser:

   ```bash
   hey auth login
   ```

3. Download `Hey-Alfred.alfredworkflow` from the [latest release](https://github.com/maneetpaul/hey-alfred/releases/latest) and double-click it. Alfred shows the workflow's settings; click **Import**.

4. Open Alfred, type `hey` and a space.

**To update,** download the newest release and double-click it again. Your settings are kept.

## Usage

See your unread Imbox, Reply Later and Set Aside, or search your email, via the `hey` keyword.

| Type | What happens |
|---|---|
| `hey` | Choose Imbox (unread only), Reply Later or Set Aside |
| `hey` and some words | Search your email. <kbd>↩</kbd> opens a result in HEY |

In the window:

| Key | What it does |
|---|---|
| <kbd>↑</kbd> <kbd>↓</kbd> | Move through the list |
| <kbd>←</kbd> <kbd>→</kbd> | Switch box (or <kbd>⌘</kbd><kbd>1</kbd>, <kbd>⌘</kbd><kbd>2</kbd>, <kbd>⌘</kbd><kbd>3</kbd>) |
| <kbd>↩</kbd> or <kbd>R</kbd> | Open the email in HEY, where you can read and reply |
| <kbd>E</kbd> | Mark as seen |
| <kbd>L</kbd> | Move to Reply Later |
| <kbd>A</kbd> | Move to Set Aside |
| <kbd>Z</kbd> | Bubble up: then <kbd>1</kbd> for tomorrow, <kbd>2</kbd> for Saturday, <kbd>3</kbd> for Monday. <kbd>Z</kbd> again cancels |

**E, L, A and the bubble-up choices change your real mailbox straight away.** There's no undo key, but you can put an email back in HEY. HEY's tool schedules bubble-ups for 08:00 UTC; the window shows what time that is for you.

**To change the keyword,** open Alfred Settings → Workflows → Hey Alfred → **Configure Workflow…** and edit **Keyword**.

## Your email stays yours

The workflow runs the `hey` tool already signed in on your Mac. It never sees your password, and it doesn't save or log your email. It never sends, replies, trashes or deletes.

If something is wrong, such as being signed out, the window says what to do. For anything else, run `hey doctor` in Terminal or [open an issue](https://github.com/maneetpaul/hey-alfred/issues), leaving out anything private.

## Made with AI

I built this with [Claude](https://claude.com), which wrote most of the code. I designed and tested it.

## License

[MIT](LICENSE). Not affiliated with or endorsed by HEY, 37signals or Alfred.
