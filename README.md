# just_rower

A personal indoor cycling app for a Wahoo KICKR CORE.

The first version includes live FTMS and BLE heart-rate metrics, automatic sensor reconnect, a simulator, configurable FTP and heart-rate settings, live power and heart-rate zones, ride tracking with autosave/recovery, summaries, and TCX export. It also supports FTMS target-power (ERG) control when the connected trainer advertises target-power support. Open the Sensors tab to connect devices and keep the ride dashboard uncluttered. The Wahoo KICKR CORE and Garmin Fenix 6X Pro connections have been confirmed on the user's setup; ERG control still needs a real-trainer test. Route simulation is planned next.

## Run locally

From the project folder, start a local web server:

```powershell
python -m http.server 8000
```

Open `http://localhost:8000` in a browser that supports Web Bluetooth. Open the Sensors tab to select your devices and grant Bluetooth access. For heart rate, the Fenix 6X Pro must broadcast over Bluetooth.
