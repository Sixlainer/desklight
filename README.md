# Desk Light

A dimmer for your [Home Assistant](https://www.home-assistant.io) lights on the [BUSY Bar](https://busy.app):
the wheel sets the brightness, a press switches to colour temperature, and Start/Pause turns the light off and on.

[![Desk Light on a BUSY Bar next to the lamp it dims](media/demo.gif)](media/demo.mp4)

The same clip [as a video](media/demo.mp4).

| | |
|---|---|
| <img src="media/bright.gif" width="360" alt="Brightness"> | `BRIGHT`: the wheel sets the brightness |
| <img src="media/warm.gif" width="360" alt="Colour temperature"> | `WARM`: the wheel goes from warm to cold |
| <img src="media/power.gif" width="360" alt="Off and on"> | **Start/Pause** turns the light off and on |

The screens above were recorded from the display of a real BUSY Bar.

The bulb on the left is the light itself: it glows in the light's colour, dimmer or brighter with it, grows rays as
the brightness goes up and turns grey when the light is off.

## Controls

| Control | What it does |
|---|---|
| **Wheel** | Changes the brightness; in `WARM`, the colour temperature. Turned up while the light is off, switches it on |
| **OK** (press the wheel) | Switches between `BRIGHT` and `WARM` |
| **Start/Pause** | Turns the light off and on |
| **Back** | Leaves the app |

`WARM` is there only for lights that can change their colour temperature. With any other light **OK** does nothing.

The light comes back on at the brightness it had. Whatever changes the light elsewhere (a switch, an automation,
the Home Assistant app) shows up on the BUSY Bar within two seconds.

The back display shows the name of the light and a reminder of the two buttons.

## Setup

You need Home Assistant on the same network as the BUSY Bar, reachable by `http://`.

1. In Home Assistant open your profile, then **Security**, and create a **long-lived access token**.
2. Find the entity ID of the light: **Settings**, **Devices & services**, **Entities**. It looks like `light.desk_lamp`.
3. Open the Desk Light settings in the BUSY app and fill them in:

| Setting | What to enter |
|---|---|
| **Home Assistant address** | For example `http://192.168.1.10:8123` |
| **Long-lived access token** | The token from step 1 |
| **Lights** | The entity ID from step 2. `light.` in front may be left out |
| **Wheel step** | How much one click of the wheel changes the brightness: 2%, 5% or 10% |

The app picks up new settings by itself within a few seconds; there is no need to restart it.

### Several lights

Enter several entity IDs separated by commas, for example `light.desk_lamp, light.floor_lamp`, and the wheel
moves them all together. The display then shows the average brightness of the ones that are on, and the range of
`WARM` is the one every tunable light among them can reach.

### What the display says when something is wrong

| On the display | What it means |
|---|---|
| `Set up in app settings` | The address, the token or the light is not filled in |
| `Connecting...` | Waiting for the first answer from Home Assistant |
| `Bad token` | Home Assistant refused the token |
| `No such light` | Home Assistant has no entity with this ID |
| `No reply` | Home Assistant did not answer three times in a row |

On any of these except `Connecting...`, **OK** starts a demo: the same dimmer with no light behind it.

### About the token

A long-lived access token lets its holder do everything its Home Assistant user can do, not only dim a light.
The token is kept in the app's settings on the BUSY Bar and is sent only to the address you entered, over your
local network. If that worries you, create a separate Home Assistant user without administrator rights and
make the token for it. To take the access back, delete the token in Home Assistant.

## How it works

The BUSY Bar talks to Home Assistant directly, over its REST API; nothing else has to be installed and nothing
leaves your network.

- Every two seconds the app reads `GET /api/states/<entity>` for each light.
- A turn of the wheel is drawn at once and sent as `POST /api/services/light/turn_on` with `brightness_pct` or
  `color_temp_kelvin`; **Start/Pause** sends `turn_on` or `turn_off`. Only one request is in flight at a time, so
  a fast spin of the wheel is sent as the value it ended on, not as every click along the way.
- For a second and a half after a turn the app trusts the wheel rather than Home Assistant, so the number does not
  jump back while the light is still catching up.

## Install

Until the app is in the BUSY Bar Apps Catalog, build it and install the archive with `busy-cli app install`.

## Development

The app is written in TypeScript for the BUSY Bar's JavaScript runtime.

```sh
npm ci
npm run typecheck
npm run build         # dist/io.github.sixlainer.desklight.tgz
```

| Path | What it is |
|---|---|
| `src/main.ts` | The whole app: reading the settings, talking to Home Assistant, drawing, input |
| `src/appmeta/settings.json` | The settings shown in the BUSY app |
| `DESCRIPTION.md` | The text shown in the BUSY Bar Apps Catalog |
| `tools/record-demo.py` | Records the bar's display for the pictures above: `python3 tools/record-demo.py <bar address> <output folder>` |

`tools/record-demo.py` launches the app on the bar and plays it through the bar's HTTP API, so the lights named in
the settings really are dimmed, tuned and switched off and on while it runs.

## License

[MIT](LICENSE). All artwork in this repository is original.

Desk Light is an independent project. It is not affiliated with or endorsed by Home Assistant or the Open Home Foundation.
