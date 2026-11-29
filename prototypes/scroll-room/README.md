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
2. **Open and study.** The selected scroll opens in a high-contrast paper panel beside the desk on desktop and inline on mobile. It shows the existing course title, pattern, explanation, and lesson links. Enter, Space, and touch open the scroll. Focus moves to the panel heading. Reduced-motion mode reveals it immediately.
3. **Return to the room.** Use browser Back from the course to return to the selection. Restore focus to the returning lesson link when possible, and to the scroll button when closing the study panel. Show each scroll on the completed shelf as a revisit control once all five of its lessons are marked practised by the existing course. Keep incomplete scrolls available and show their progress in text.

## Course integration

The room has no storage writes. Its shelf reads `kotoba-550-sandbox-v1` on the preview origin and counts the same per-lesson completion records as `progressFor` in `course.js`. Missing storage is an empty preview. An unreadable record yields unavailable progress. The existing sandbox course handles lesson activity and saves only to preview-origin storage. Lessons are launchable from the room only on the loopback preview. Coordinate future shared changes with [Issue #1](https://github.com/rsmaxord-io/kotoba-Japanese-Learning/issues/1).

## Visual and audio assets

`room.jpg` is an original background generated with OpenAI ImageGen for this pilot. No external imagery, visual assets, or audio were added. The scroll controls use CSS and system fonts. Optional room audio is deferred. The regular lesson audio comes from the existing course.

## Prototype review

The pilot was checked in a browser at desktop width and at 375 px. Both units opened through existing sandbox lesson routes, and browser Back restored focus to the chosen lesson. Test records on a separate local origin covered empty, partial, complete, and unreadable progress. The checks verified that opening and revisiting scrolls left both progress records intact. The existing `tests/test_cafe_home.py` suite could not start Chromium in the shell sandbox.

The course owner should review the prototype before integration.
