# Playroom

Five playable games in one browser-based lobby: Castaway (separate survival game), 2048, Minesweeper, Snake, Lights Out. No dependencies or server-side processing. Open /games/ on GitHub Pages. The four new games use shared UI and independent engine state. Local best scores, fastest Minesweeper times, and fewest Lights Out moves are stored on-device. Castaway has its own save. Other ongoing games reset when leaving their page.

Tests executed: 2048 merge and scoring; Minesweeper safe first click, exact mine count, and win; Snake growth, reverse-direction restriction, wall collision; fifty generated Lights Out puzzles verified solvable. DOM-stub smoke tests exercised all five lobby cards and four game boards, movement, first click, start/pause, light toggle, and return navigation. Actual browser rendering and mobile touch testing remain unverified.
