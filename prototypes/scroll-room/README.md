# Scroll room pilot

Local prototype for [Issue #2](https://github.com/rsmaxord-io/kotoba-Japanese-Learning/issues/2) and the first two Foundation units.

## Run locally

From the worktree root, run `python3 prototypes/scroll-room/preview.py` and open the URL it prints. The server binds only to `127.0.0.1` and selects a free port. Keep it running while practicing so the browser continues to use the same preview origin. Press Ctrl+C to stop it.

| Scroll | Foundation unit | Existing lessons |
| --- | --- | --- |
| 1 | The five vowels | 1–5 |
| 2 | Beat, long vowel, small っ | 6–10 |

The room reads unit text and lesson membership from the course's existing `course-data/curriculum.js`. Lesson links use `course.html?sandbox=1#lesson-<id>` on the local preview origin.

## Desktop and mobile walkthrough

1. **Choose a scroll.** On desktop, a tatami room with shōji frames the two scrolls on a low desk. Show each scroll as a labeled button. On a narrow screen, place the two full-width choices above the completed shelf so the art can crop without hiding controls.
2. **Open and study.** A rolled scroll flies from the selected desk control to the study panel beside the desk on desktop and inline on mobile. Focus moves straight to the panel heading. Enter, Space, and touch use the same controls. Reduced-motion mode opens the panel immediately without a flight.
3. **Resume practice.** The room entrance shows a direct resume link when a lesson in either pilot unit has a valid saved position and is still in progress. It prefers the last saved lesson among those eligible. The matching rows in the study panel also say Resume. Links open the existing sandbox course at the saved lesson, where the course restores its own position.
4. **Return to the room.** Browser Back restores the selected scroll and focuses the lesson link. Closing the panel returns focus to its opening control. A completed scroll appears on the shelf once all five existing lessons are marked practised.

## Course integration

The room has no storage writes. Its shelf reads `kotoba-550-sandbox-v1` on the preview origin and counts the same per-lesson completion records as `progressFor` in `course.js`. Missing storage is an empty preview. An unreadable record yields unavailable progress. The existing sandbox course handles lesson activity and saves only to preview-origin storage. Lessons are launchable from the room only on the loopback preview. Coordinate future shared changes with [Issue #1](https://github.com/rsmaxord-io/kotoba-Japanese-Learning/issues/1).

## Visual and audio assets

`room.jpg` is an original background generated with OpenAI ImageGen for this pilot. No external imagery, visual assets, or audio were added. The scroll controls use CSS and system fonts. Optional room audio is deferred. The regular lesson audio comes from the existing course.

## Prototype review

The pilot was checked in a browser at desktop width and at 375 px. Both units opened through existing sandbox lesson routes, and browser Back restored focus to the chosen lesson. Test records on a separate local origin covered empty, partial, complete, and unreadable progress. The checks verified that opening and revisiting scrolls left both progress records intact. The existing `tests/test_cafe_home.py` suite could not start Chromium in the shell sandbox.

The course owner should review the prototype before integration.
