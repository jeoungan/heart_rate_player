# Heart Rate Serial Player

Arduino pulse sensor data is saved as `serial_monitor_*.txt` and replayed in a browser as a recent-window waveform chart. The replay player works with saved data only, so it can be hosted on GitHub Pages without Arduino or serial-port permission.

## Files

- `code_test/code_test.ino`: Arduino sketch that prints `value1_value2:<number>` at `9600 baud`.
- `heart_rate_recorder/heart_rate_recorder.html`: local recorder that can read a serial port and export text/spreadsheet files.
- `heart_rate_player/heart_rate_player.html`: static replay player for saved serial monitor text files.
- `serial_monitor_*.txt`: deployable replay data files.
- `index.html`: GitHub Pages entry page with sample recording links.

Generated spreadsheet files such as `heart_rate_*.xlsx` are ignored by Git because the browser player only needs the text recording.

## HTML Heart Rate Player

Open `heart_rate_player/heart_rate_player.html` to replay a saved serial monitor recording. The player shows only the recent waveform window, similar to Arduino Serial Plotter, while the full text file remains available as source data.

Local preview:

```text
node heart_rate_player/server.js
```

Then open:

```text
http://127.0.0.1:8766/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt
```

You can also use the root page:

```text
http://127.0.0.1:8766/?data=serial_monitor_20260603_150257.txt
```

The `data` query parameter should point to a text file that is included in the same deployed repository.

## GitHub Pages Deployment

Before deploying, run the verification suite:

```text
npm test
```

On Windows PowerShell, if script execution policy blocks `npm.ps1`, run:

```text
npm.cmd test
```

If browser smoke tests are unavailable on your machine, run the fast checks:

```text
npm run test:fast
```

First-time git setup:

```text
git init
git add .
git commit -m "feat: add heart rate player"
```

Create a GitHub repository, then connect and push:

```text
git remote add origin https://github.com/<your-name>/<your-repo>.git
git branch -M main
git push -u origin main
```

In GitHub, enable Pages from `Settings -> Pages -> Deploy from a branch`, then choose `main` and `/root`.

After deployment, open:

```text
https://<your-name>.github.io/<your-repo>/
```

To auto-load a recording:

```text
https://<your-name>.github.io/<your-repo>/?data=serial_monitor_20260603_150257.txt
```

Direct player URL:

```text
https://<your-name>.github.io/<your-repo>/heart_rate_player/heart_rate_player.html?data=../serial_monitor_20260603_150257.txt
```

## Adding More Replay Data

1. Save or copy a new `serial_monitor_YYYYMMDD_HHMMSS.txt` file into the repository.
2. Commit and push the file.
3. Open the GitHub Pages URL with `?data=<file-name>`.

Recording new data still requires the user's browser permission because serial access is controlled by Web Serial. Replaying existing data does not require that permission.
