"""Browser integration tests. Run with python3 tests/test_cafe_home.py.

Requires Python Playwright and Chromium. Set KOTOBA_CHROMIUM if using a
system Chromium at a different path.
"""
import json
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import unittest

from playwright.sync_api import expect, sync_playwright


ROOT = Path(__file__).resolve().parents[1]
LEARNER_KEY = "kotoba-learner-sandbox-v1"
COURSE_KEY = "kotoba-550-sandbox-v1"


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_args):
        pass


class CafeHomeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.server = ThreadingHTTPServer(
            ("127.0.0.1", 0),
            partial(QuietHandler, directory=ROOT.parent),
        )
        cls.addClassCleanup(cls.server.server_close)
        Thread(target=cls.server.serve_forever, daemon=True).start()
        cls.addClassCleanup(cls.server.shutdown)
        cls.base = f"http://127.0.0.1:{cls.server.server_port}/{ROOT.name}/"

        playwright = cls.enterClassContext(sync_playwright())
        executable = Path(os.environ.get("KOTOBA_CHROMIUM", "/usr/bin/chromium"))
        cls.browser = playwright.chromium.launch(
            executable_path=str(executable) if executable.is_file() else None,
        )
        cls.addClassCleanup(cls.browser.close)

    def setUp(self):
        self.context = self.browser.new_context(reduced_motion="reduce")
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))

    def tearDown(self):
        self.assertEqual(self.errors, [])

    def open_home(self, page="course.html"):
        self.page.goto(self.base + page + "?sandbox=1")
        expect(self.page.locator("#cafe-title")).to_be_visible()

    def learner_state(self):
        self.page.evaluate("() => LearnerHub.whenIdle()")
        return self.page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", LEARNER_KEY)

    def expect_counter(self, *kinds):
        counter = self.page.get_by_role("group", name="Drinks served")
        expect(counter.locator("img")).to_have_count(len(kinds))
        for index, kind in enumerate(kinds):
            drink = counter.locator("img").nth(index)
            expect(drink).to_have_attribute("data-drink", kind)
            expect(drink).to_be_visible()
            self.assertTrue(drink.evaluate("image => image.decode().then(() => image.naturalWidth > 0)"))

    def test_friend_order_uses_the_menu_and_can_be_corrected(self):
        self.open_home()
        support = self.page.get_by_role("button", name="English support")
        tea_on_menu = self.page.locator('[data-menu-drink="tea"]')
        expect(tea_on_menu.locator('[lang="ja"]')).to_have_text("お茶")
        expect(tea_on_menu.get_by_text("Tea", exact=True)).to_be_hidden()
        support.click()
        expect(tea_on_menu.get_by_text("Tea", exact=True)).to_be_visible()
        support.click()
        expect(tea_on_menu.get_by_text("Tea", exact=True)).to_be_hidden()
        self.page.locator("#cafe-order-iced").click()
        self.expect_counter("iced")
        self.page.get_by_role("button", name="Order for a friend").click()
        expect(self.page.locator(".cafe-friend-line")).to_have_text("お茶、飲みたいな。")
        expect(self.page.get_by_text("I’d like some tea.", exact=True)).to_be_hidden()
        support.click()
        expect(self.page.get_by_text("I’d like some tea.", exact=True)).to_be_visible()
        support.click()
        self.page.get_by_text("Pronunciation", exact=True).click()
        expect(self.page.get_by_text("おちゃ、のみたいな。", exact=True)).to_be_visible()
        with self.page.expect_response(lambda response: "assets/cafe-voice/friend.mp3" in response.url) as audio:
            self.page.get_by_role("button", name="Hear your friend").click()
        self.assertIn(audio.value.status, (200, 206))
        expect(self.page.locator(".cafe-pattern")).to_contain_text("をください")
        expect(self.page.locator("#cafe-transfer-tea strong")).to_have_text("お茶")
        self.page.locator("#cafe-transfer-coffee").click()
        self.expect_counter("iced", "iced")
        expect(self.page.locator("#japan-journal")).to_contain_text("Transfer attempt")
        self.page.evaluate("() => LearnerHub.whenIdle()")
        self.page.reload()
        self.expect_counter("iced", "iced")
        self.page.locator("#cafe-transfer-tea").click()
        self.expect_counter("iced", "tea")
        expect(self.page.locator("#cafe-step")).to_have_text("はい、お茶です。")
        expect(self.page.locator(".cafe-model")).to_have_text("お茶をください。")
        expect(self.page.locator("#japan-journal")).to_contain_text("Guided transfer practice")
        self.assertEqual(self.learner_state()["abilities"], {})
        self.page.get_by_role("link", name="My Japan Journal", exact=True).click()
        self.page.go_back()
        self.expect_counter("iced", "tea")

    def test_speech_precedes_cup_swap_and_can_be_muted(self):
        self.page.emulate_media(reduced_motion="no-preference")
        self.open_home()
        hot_audio = lambda response: "assets/cafe-voice/hot.mp3" in response.url
        with self.page.expect_response(hot_audio) as hot_reply:
            self.page.locator("#cafe-order-hot").click()
        self.assertIn(hot_reply.value.status, (200, 206))
        self.expect_counter("hot")

        self.page.evaluate("""() => {
          document.querySelector('.cafe-encounter').addEventListener('click', event => {
            if (!event.target.closest('#cafe-repair')) return;
            window.duringReply = {
              line: document.querySelector('#cafe-step').textContent,
              cup: document.querySelector('.cafe-counter img').dataset.drink,
              leaving: document.querySelector('.cafe-counter img').classList.contains('cafe-leaving')
            };
          });
        }""")
        with self.page.expect_response(lambda response: "assets/cafe-voice/correction.mp3" in response.url) as correction:
            self.page.locator("#cafe-repair").click()
        self.assertIn(correction.value.status, (200, 206))
        self.assertEqual(self.page.evaluate("window.duringReply"), {
            "line": "はい、アイスコーヒーですね。", "cup": "hot", "leaving": True
        })
        self.expect_counter("iced")

        sound = self.page.get_by_role("button", name="Reply audio")
        sound.click()
        expect(sound).to_have_attribute("aria-pressed", "false")
        self.page.get_by_role("button", name="Replay the café").click()
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        self.page.locator("#cafe-order-hot").click()
        self.expect_counter("hot")
        self.assertFalse(any("assets/cafe-voice/hot.mp3" in url for url in requests))
        self.page.get_by_role("button", name="Listen to the barista").click()
        expect(self.page.locator(".cafe-speech")).to_have_class("cafe-speech cafe-speaking")

    def test_failed_reply_audio_keeps_the_encounter_playable(self):
        self.page.emulate_media(reduced_motion="no-preference")
        self.open_home()
        self.page.route("**/assets/cafe-voice/hot.mp3?*", lambda route: route.abort())
        self.page.locator("#cafe-order-hot").click()
        expect(self.page.get_by_text("Audio is unavailable.", exact=False)).to_be_visible()
        self.expect_counter("hot")
        self.page.locator("#cafe-repair").click()
        self.expect_counter("iced")

    def test_legacy_cafe_milestone_and_regular_train_intro(self):
        self.open_home()
        saved = {"triedAt": 1000, "completedAt": 1200}
        self.page.evaluate(
            "([key, saved]) => localStorage.setItem(key,"
            " JSON.stringify({version: 1, items: {}, abilities: {}, journeys: {'cafe-counter': saved}}))",
            [LEARNER_KEY, saved],
        )
        self.page.reload()
        self.expect_counter("iced")
        expect(self.page.locator("#japan-journal")).to_contain_text("Ordered an iced coffee")
        self.assertEqual(self.learner_state()["journeys"]["cafe-counter"], saved)
        self.page.goto(self.base + "learn.html?sandbox=1#journey-train")
        expect(self.page.get_by_role("button", name="Step into the conversation")).to_be_visible()

    def test_hot_order_can_be_repaired_and_saved(self):
        self.open_home()
        with self.page.expect_response(
            lambda response: "assets/cafe-voice/opening.mp3" in response.url
        ) as audio:
            self.page.get_by_role("button", name="Listen to the barista").click()
        self.assertIn(audio.value.status, (200, 206))

        english = self.page.get_by_role("button", name="English support")
        english.press("Enter")
        expect(english).to_have_attribute("aria-pressed", "true")
        expect(self.page.locator("#cafe-order-hot")).to_contain_text("Hot coffee, please.")
        self.page.locator("#cafe-order-hot").press("Enter")
        expect(self.page.get_by_role("heading", name="ホットコーヒーです。")).to_be_focused()
        self.expect_counter("hot")
        expect(self.page.locator("#japan-journal")).to_contain_text("Scene tried")
        self.assertIsNone(self.learner_state()["journeys"]["cafe-counter"].get("completedAt"))

        self.page.reload()
        self.expect_counter("hot")
        self.page.locator("#cafe-repair").press("Enter")
        expect(self.page.get_by_role("heading", name="はい、アイスコーヒーですね。")).to_be_focused()
        self.expect_counter("iced")
        expect(self.page.locator("#japan-journal")).to_contain_text("Guided scene complete")
        state = self.learner_state()
        self.assertTrue(state["journeys"]["cafe-counter"]["completedAt"])
        self.assertTrue(state["journeys"]["cafe-counter"]["correctedAt"])
        self.assertEqual(state["abilities"], {})
        self.assertEqual(state["items"], {})

        self.page.reload()
        expect(self.page.locator("#japan-journal")).to_contain_text("Corrected a hot coffee order to iced coffee")
        self.expect_counter("iced")
        expect(self.page.locator("#cafe-next-link")).to_contain_text("Can you ask whether this train stops in Kyoto?")
        self.page.locator("#cafe-next-link").click()
        expect(self.page).to_have_url(self.base + "learn.html?from=cafe&sandbox=1#journey-train")
        expect(self.page.get_by_role("heading", name="Check before you board")).to_be_visible()
        expect(self.page.locator(".platform-controls")).to_contain_text("Ask the attendant if this train stops there.")
        expect(self.page.locator('[data-act="begin"]')).to_have_count(0)
        self.assertNotIn("train", self.learner_state()["journeys"])
        self.page.get_by_role("button", name="京都に行きたいです。", exact=False).first.click()
        self.page.get_by_role("button", name="See what happens").click()
        state = self.learner_state()
        self.assertEqual(state["journeys"]["train"]["stage"], "conversation")
        self.assertNotEqual(state["journeys"]["train"]["node"], "ask")
        self.page.reload()
        expect(self.page.locator(".platform-controls")).not_to_contain_text("Ask the attendant if this train stops there.")

    def test_direct_iced_order_from_index_and_replay(self):
        self.open_home("index.html")
        self.page.locator("#cafe-order-iced").click()
        expect(self.page.get_by_role("heading", name="Your iced coffee", exact=True)).to_be_visible()
        saved = self.learner_state()["journeys"]["cafe-counter"]
        self.page.get_by_role("button", name="Replay the café").click()
        self.page.locator("#cafe-order-hot").click()
        self.expect_counter("hot")
        replayed = self.learner_state()["journeys"]["cafe-counter"]
        self.assertEqual(replayed["completedAt"], saved["completedAt"])
        self.assertIsNone(replayed.get("correctedAt"))
        self.page.reload()
        self.expect_counter("hot")
        expect(self.page.locator("#japan-journal")).to_contain_text("Ordered an iced coffee")
        self.assertIsNone(
            self.page.evaluate("localStorage.getItem('kotoba-learner-v1')")
        )

    def test_returning_learner_keeps_course_and_journey_progress(self):
        self.open_home()
        now = 1_700_000_000_000
        progress = {
            "version": 1, "last": 1, "activeBand": "Foundation", "theme": "light",
            "done": {}, "drafts": {"1": {"transfer": "Saved course draft"}},
            "positions": {"1": {"stage": 1, "unlocked": 1}},
        }
        state = {
            "version": 1,
            "items": {"ability:train": {
                "id": "ability:train", "kind": "ability", "front": "Ask about the train",
                "answer": "どこで乗り換えますか。", "abilityId": "train", "dueAt": now,
                "step": 2, "history": [],
            }},
            "abilities": {
                "train": {
                    "practiceAt": now, "transferAt": now, "recalledAt": now + 86_400_000,
                    "output": "どこで乗り換えますか。",
                },
                "water": {"practiceAt": now, "output": "お水をください。"},
            },
            "journeys": {"checkout": {"stage": "conversation", "node": "ask"}},
        }
        self.page.evaluate(
            "([courseKey, progress, learnerKey, state]) => {"
            "  localStorage.setItem(courseKey, JSON.stringify(progress));"
            "  localStorage.setItem(learnerKey, JSON.stringify(state));"
            "}",
            [COURSE_KEY, progress, LEARNER_KEY, state],
        )
        self.page.reload()
        journal = self.page.locator("#japan-journal")
        expect(journal).to_contain_text("Recalled later")
        expect(journal).to_contain_text("Journey complete")
        expect(journal).to_contain_text("Journey tried")
        expect(journal.get_by_role("link", name="Resume journey")).to_have_attribute(
            "href", "learn.html?sandbox=1#journey-checkout"
        )

        self.page.locator("#cafe-order-iced").click()
        updated = self.learner_state()
        self.assertEqual(updated["items"]["ability:train"]["step"], 2)
        self.assertEqual(updated["items"]["ability:train"]["dueAt"], now)
        self.assertEqual(updated["abilities"]["train"]["recalledAt"], now + 86_400_000)
        self.assertEqual(updated["journeys"]["checkout"], state["journeys"]["checkout"])
        self.assertEqual(
            self.page.evaluate("(key) => JSON.parse(localStorage.getItem(key))", COURSE_KEY),
            progress,
        )

        self.page.get_by_role("link", name="Resume lesson 1").click()
        expect(self.page.locator('[data-step="1"]')).to_have_attribute("aria-current", "step")
        self.page.locator(".skip").focus()
        self.page.keyboard.press("Enter")
        expect(self.page.locator("#main")).to_be_focused()
        expect(self.page).to_have_url(self.base + "course.html?sandbox=1#lesson-1")
        self.page.evaluate("() => KotobaCourseSaving.whenIdle()")

        self.page.goto(self.base + "learn.html?sandbox=1#review")
        expect(self.page.get_by_role("heading", name="Your words, coming back.")).to_be_visible()
        with self.page.expect_download() as download:
            self.page.get_by_role("button", name="Export my learning history").click()
        exported = json.loads(download.value.path().read_text())
        self.assertIn("cafe-counter", exported["journeys"])
        self.assertEqual(exported["items"]["ability:train"]["step"], 2)

    def test_navigation_and_curriculum_deep_links(self):
        self.open_home()
        nav = self.page.get_by_role("navigation", name="Explore Kotoba")
        nav.get_by_role("link", name="My Japan Journal").click()
        expect(self.page.locator("#japan-journal")).to_be_focused()
        nav.get_by_role("link", name="Courses", exact=True).click()
        expect(self.page.locator("#courses")).to_be_focused()
        self.page.go_back()
        expect(self.page.locator("#japan-journal")).to_be_focused()
        self.assertTrue(self.page.evaluate(
            "() => KOTOBA_COURSE.units.length === 110 && KOTOBA_COURSE.lessons.length === 550"
            " && KOTOBA_COURSE.lessons.every((lesson, index) => lesson.id === index + 1)"
        ))
        self.page.goto(self.base + "course.html?sandbox=1#band-N1")
        expect(self.page.get_by_role("heading", name="N1", exact=True)).to_be_visible()
        for number in (1, 25, 351, 550):
            self.page.goto(self.base + f"course.html?sandbox=1#lesson-{number}")
            expect(self.page.locator("#lesson-title")).to_be_visible()
            expect(self.page.locator('[data-action="next-stage"]')).to_be_enabled()

    def test_small_screen_and_reduced_motion(self):
        self.page.set_viewport_size({"width": 320, "height": 740})
        self.open_home()
        self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), 320)
        self.assertTrue(self.page.locator(".cafe-scene-image img").evaluate(
            "(image) => image.currentSrc.endsWith('cafe-counter-small.webp')"
        ))
        self.page.locator("#cafe-order-hot").click()
        expect(self.page.locator(".cafe-served")).to_have_css("animation-name", "none")
        expect(self.page.locator("#cafe-repair")).to_be_visible()
        self.page.locator("#cafe-repair").click()
        expect(self.page.locator("#cafe-next-link")).to_be_visible()

    def test_tablet_stage_keeps_order_controls_clickable(self):
        self.page.set_viewport_size({"width": 768, "height": 900})
        self.open_home()
        self.page.get_by_role("button", name="English support").click()
        self.page.locator("#cafe-order-iced").click()
        self.page.get_by_role("button", name="Order for a friend").click()
        self.page.locator("#cafe-transfer-tea").click()
        self.expect_counter("iced", "tea")
        self.page.reload()
        self.page.get_by_role("button", name="Replay the café").click()
        expect(self.page.locator("#cafe-order-iced")).to_be_visible()
        self.assertEqual(self.page.evaluate("document.documentElement.scrollWidth"), 768)

    def test_cafe_save_uses_existing_recovery_controls(self):
        self.page.add_init_script("""
            const setItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (key, value) {
              if (key === 'kotoba-learner-sandbox-v1' && !window.allowLearningSave) {
                throw new DOMException('Test quota exhausted', 'QuotaExceededError');
              }
              return setItem.call(this, key, value);
            };
        """)
        self.open_home()
        self.page.locator("#cafe-order-iced").click()
        recovery = self.page.locator("#learner-saving-status")
        expect(recovery).to_contain_text("Changes are kept in this tab")
        expect(self.page.locator("#japan-journal")).to_contain_text("Guided scene complete")
        self.assertIsNone(self.learner_state())

        self.page.evaluate("window.allowLearningSave = true")
        recovery.get_by_role("button", name="Retry saving").click()
        expect(recovery).to_have_count(0)
        self.assertTrue(self.learner_state()["journeys"]["cafe-counter"]["completedAt"])

    def test_home_enhancement_failure_keeps_course_available(self):
        self.page.route("**/cafe-home.js?*", lambda route: route.abort())
        self.page.goto(self.base + "course.html?sandbox=1")
        self.page.get_by_role("link", name="Start my first lesson").click()
        expect(self.page.locator("#lesson-title")).to_be_visible()


if __name__ == "__main__":
    unittest.main(verbosity=2)
