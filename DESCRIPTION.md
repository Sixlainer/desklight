# Desk Light

A dimmer for your Home Assistant lights. The wheel sets the brightness, a press switches to colour temperature, and Start/Pause turns the light off and on.

The bulb on the display is the light itself: it glows in the light's colour, grows rays as the brightness goes up and turns grey when the light is off.

## Controls

- **Wheel** changes the brightness; in `WARM`, the colour temperature. Turned up while the light is off, it switches the light on.
- **OK** (press the wheel) switches between `BRIGHT` and `WARM`, for lights that can change their colour temperature.
- **Start/Pause** turns the light off and on. It comes back at the brightness it had.
- **Back** leaves the app.

Whatever changes the light elsewhere shows up on the display within two seconds.

## Setup

You need Home Assistant on the same network as the BUSY Bar. Open the app's settings and enter:

- **Home Assistant address**, for example `http://192.168.1.10:8123`.
- **Long-lived access token**: in Home Assistant open your profile, then Security, and create one.
- **Lights**: the entity ID of the light, for example `light.desk_lamp`. Several lights, separated by commas, move together.
- **Wheel step**: 2%, 5% or 10% per click.

Until it is set up, or when Home Assistant does not answer, the display says what is missing; press **OK** there to try a demo. The app picks up new settings by itself within a few seconds.

## Privacy

The BUSY Bar talks to Home Assistant directly over your local network. The token is kept in the app's settings on the BUSY Bar and is sent only to the address you entered. Nothing else is installed and nothing leaves your network.
