"""Tests for the workflow's scripts, run against a fake `hey`.

Run from this folder's parent: python3 tests/test_workflow.py
"""
import json, os, pathlib, plistlib, subprocess, tempfile, unittest

ROOT = pathlib.Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / "workflow"
SCRIPTS = WORKFLOW / "HeyAlfred.alfredui" / "scripts"
FAKE = ROOT / "tests" / "fake-bin"


class Workflow(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        self.log = pathlib.Path(self.temp.name) / "calls"

    def tearDown(self):
        self.temp.cleanup()

    def script(self, path, *args, mode="", dirs=FAKE):
        env = {"HOME": self.temp.name, "PATH": "/usr/bin:/bin", "HEY_ALFRED_DIRS": str(dirs),
               "FAKE_HEY": mode, "FAKE_HEY_LOG": str(self.log)}
        done = subprocess.run([str(path), *args], env=env, capture_output=True, text=True)
        self.assertEqual(done.returncode, 0, done.stderr)
        self.assertEqual(done.stderr, "")
        return json.loads(done.stdout) if done.stdout.strip() else None

    def menu(self, query="", **kw):
        return self.script(WORKFLOW / "menu", query, **kw)["items"]

    def box(self, *args, **kw):
        return self.script(SCRIPTS / "load-box", *args, **kw)

    def triage(self, command, uid="101:topics/601", count="5", bubble="false", **kw):
        return self.script(SCRIPTS / "triage", command, uid, count, bubble, **kw)

    def calls(self):
        return [json.loads(line) for line in self.log.read_text().splitlines()] if self.log.exists() else []

    def rows(self, reply):
        return reply["update"]["ids"]["mailList"]["data"]["src"]

    # The menu

    def test_menu_lists_boxes_without_reading_mail(self):
        self.assertEqual([i.get("arg") for i in self.menu()], ["imbox", "replylater", "setaside", None])
        self.assertEqual(self.calls(), [])

    def test_search_opens_the_thread(self):
        [item] = self.menu("garden")
        self.assertEqual(item["arg"], "https://app.hey.com/topics/602")
        self.assertEqual(item["variables"], {"action": "open"})
        self.assertIn("Tom Okafor", item["subtitle"])

    def test_search_words_are_never_options(self):
        self.menu("--all; rm")
        self.assertEqual(self.calls(), [["search", "--json", "--", "--all; rm"]])

    def test_box_name_comes_before_results(self):
        self.assertEqual(self.menu("reply l")[0]["arg"], "replylater")

    def test_no_results(self):
        self.assertEqual(self.menu("nothing")[0]["title"], "No emails found")

    # The window

    def test_imbox_shows_only_unread(self):
        reply = self.box("imbox")
        self.assertEqual(len(self.rows(reply)), 5)
        self.assertEqual(reply["update"]["ids"]["viewTitle"]["text"], "Imbox · unread  ·  5")

    def test_imbox_stops_reading_at_the_first_seen_email(self):
        self.box("imbox")
        self.assertEqual(len(self.calls()), 1)

    def test_imbox_reads_on_while_everything_is_unread(self):
        uids = [r["uid"] for r in self.rows(self.box("imbox", mode="two-pages"))]
        self.assertEqual((len(uids), uids[-1]), (6, "107:topics/607"))
        self.assertEqual([c[4:] for c in self.calls()], [[], ["--page", "p2"]])

    def test_a_huge_imbox_has_a_limit(self):
        self.box("imbox", mode="endless")
        self.assertEqual(len(self.calls()), 5)

    def test_rows_know_their_page(self):
        uids = [r["uid"] for r in self.rows(self.box("imbox"))]
        self.assertEqual(uids[0], "101:topics/601")
        self.assertEqual(uids[2], "103:contacts/77")  # a bundled sender

    def test_arrows_wrap_around(self):
        self.assertEqual(self.box("imbox", "prev")["variables"]["current_view"], "setaside")
        self.assertEqual(self.box("setaside", "next")["variables"]["current_view"], "imbox")

    # Triage: exactly what each key runs

    def test_open_only_opens(self):
        reply = self.triage("open", "103:contacts/77")
        self.assertEqual(reply["open"]["src"], "https://app.hey.com/contacts/77")
        self.assertEqual(self.calls(), [])

    def test_keys_run_one_command_each(self):
        for key, call in {"seen": ["seen", "101"], "later": ["move", "101", "--to", "replylater"],
                          "aside": ["move", "101", "--to", "setaside"]}.items():
            with self.subTest(key):
                self.log.unlink(missing_ok=True)
                reply = self.triage(key)
                self.assertEqual(self.calls(), [call])
                self.assertEqual(reply["variables"]["current_count"], 4)

    def test_bubble_up(self):
        for key, flag in {"bubble-tomorrow": "--tomorrow", "bubble-weekend": "--weekend",
                          "bubble-nextweek": "--next-week"}.items():
            with self.subTest(key):
                self.log.unlink(missing_ok=True)
                reply = self.triage(key, bubble="true")
                self.assertEqual(self.calls()[:2], [["bubble", "up", "101", flag], ["seen", "101"]])
                self.assertIn("Jan 5", reply["update"]["ids"]["viewTitle"]["text"])

    def test_number_keys_do_nothing_until_z(self):
        self.assertIsNone(self.triage("bubble-tomorrow"))
        self.assertEqual(self.calls(), [])

    def test_triage_ignores_a_row_that_is_not_an_email(self):
        self.triage("seen", "problem")
        self.assertEqual(self.calls(), [])

    # When `hey` can't be used

    def problem(self, **kw):
        """The same problem must show in the menu, the window and after a key."""
        row = self.rows(self.box("imbox", **kw))
        self.assertEqual([r["uid"] for r in row], ["problem"])
        seen = (row[0]["mailName.text"], row[0]["mailDetail.text"])
        ids = self.triage("seen", **kw)["update"]["ids"]
        self.assertEqual((ids["viewTitle"]["text"], ids["hints"]["text"]), seen)
        self.assertNotIn("mailList", ids)  # the email stays in the list
        [item] = self.menu("garden", **kw)
        self.assertEqual(item["title"], seen[0])
        return seen

    def test_missing(self):
        self.assertIn("Can't find", self.problem(dirs="/nowhere")[0])
        [item] = self.menu(dirs="/nowhere")
        self.assertEqual(item["arg"], "https://github.com/basecamp/hey-cli#readme")

    def test_a_different_hey(self):
        self.assertIn("different tool", self.problem(mode="other-tool")[0])

    def test_a_different_hey_does_not_hide_the_real_one(self):
        other = pathlib.Path(self.temp.name) / "other"
        other.mkdir()
        (other / "hey").write_text("#!/bin/sh\nexit 2\n")
        (other / "hey").chmod(0o755)
        self.assertEqual(len(self.menu(dirs=f"{other}:{FAKE}")), 4)

    def test_too_old(self):
        title, detail = self.problem(mode="old")
        self.assertIn("1.2.0", title)
        self.assertIn("hey upgrade", detail)

    def test_newer_is_fine(self):
        self.assertEqual(len(self.menu(mode="newer")), 4)

    def test_signed_out(self):
        self.assertIn("hey auth login", self.problem(mode="signed-out")[1])

    def test_offline(self):
        self.assertIn("Can't reach HEY", self.problem(mode="offline")[0])

    def test_refusal_shows_the_first_line(self):
        self.assertEqual(self.problem(mode="refuses")[1], "that thread cannot be replied to")

    def test_unreadable_reply(self):
        row = self.rows(self.box("imbox", mode="garbage"))
        self.assertIn("can't read", row[0]["mailName.text"])

    # The package

    def test_package(self):
        info = plistlib.loads((WORKFLOW / "info.plist").read_bytes())
        ui = json.loads((WORKFLOW / "HeyAlfred.alfredui" / "ui.json").read_text())
        self.assertEqual(info["bundleid"], ui["bundleid"])
        [setting] = info["userconfigurationconfig"]
        self.assertEqual((setting["variable"], setting["config"]["default"]), ("keyword", "hey"))
        for item in info["objects"]:
            config = item["config"]
            if "keyword" in config:
                self.assertEqual(config["keyword"], "{var:keyword}")
                self.assertTrue(os.access(WORKFLOW / config["scriptfile"], os.X_OK))
            if "path" in config:
                self.assertTrue((WORKFLOW / config["path"] / "ui.json").exists())


if __name__ == "__main__":
    unittest.main()
