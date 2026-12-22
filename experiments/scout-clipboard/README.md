# Scout’s Clipboard

I wanted to see which swaps helped, not just watch the boxes flip. This local version gives every lineup a written scout report. It carries successful picks into the next lineup, records which positions you changed, and tells you how many now match. You can work through the whole game with native selects. No popups, animation, JavaScript, photos, or outside calls.

The notebook groups each position into confirmed matches, untried players, and previously ruled-out players using all earlier guesses. It counts distinct names, not attempts, so repeating a miss cannot eliminate another player. You can still choose any original roster entry, even a previously ruled-out pick. A hidden answer remains in the ordinary untried group until the existing feedback reveals it.

The existing game remains unchanged. This preview uses its same five positions, 125 roster entries, hidden lineup, five-attempt limit, match-by-position rule, and correct-pick carryover. The scout report uses only the original match feedback and the player’s own previous guess. It reveals the hidden team only after the fifth unsuccessful guess; all five answers are already known to a player who wins.

```sh
python3 experiments/scout-clipboard/scout.py
# Open http://127.0.0.1:8791/
python3 experiments/scout-clipboard/test_scout.py src/app/App.tsx
```

Requires Python 3.10 or newer. The parser extracts the game’s narrowly structured roster literals and rejects an unsupported source format instead of silently baking another answer. The standard-library HTTP server is for local review only. There are no accounts, multiplayer claims, or services to configure. A tab refresh won’t count a second guess, and a stale form cannot replay one. Local sessions expire after two hours of inactivity and disappear when the process stops.
