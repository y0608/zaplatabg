# Заплата BG

Ad-free, tracker-free Bulgarian salary and social security calculator with dual EUR/BGN display (`1 EUR = 1.95583 BGN`). Runs entirely in the browser with no backend and no external requests.

## Features

- **Employment contract (`Трудов договор`)**: Gross → Net, Net → Gross (binary search), and total employer cost.
- **Civil contract (`Граждански договор`)**: supports 25%, 40%, and 60% normative recognized expenses.
- **Dual currency**: every amount shown simultaneously in EUR and BGN.
- **Transparent & editable parameters**: max insurable income, income tax rate (ДОД), and employer ТЗПБ rate can be adjusted directly in the UI.
- **Visual breakdown bar**: shows how total employer cost splits between net pay, employee contributions, income tax, and employer contributions.

## Run locally

```sh
python3 -m http.server -d .   # http://localhost:8000
node --test                   # run unit tests (Node 22+)
```

## License

Copyright 2026 Yoan Ivanov (https://yivanov.com). Open source under GNU AGPL 3.0.
