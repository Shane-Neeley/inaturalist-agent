# Contribute from your iNaturalist account

Bring an original photo or field recording, or a question for one observation. Your agent can prepare the draft before you log in. You choose what goes on the record. [Install the CLI](setup.md#terminal)

## Draft one item

If you heard or saw something without recording it, ask for a written draft and choose [Add](https://help.inaturalist.org/en/support/solutions/articles/151000192921-how-to-make-an-observation) in the [web uploader](https://www.inaturalist.org/observations/upload). A record without a photo or sound is [Casual grade](https://help.inaturalist.org/en/support/solutions/articles/151000169929-are-observations-required-to-have-images-or-sounds-). The CLI and MCP observation drafts require a file.

Use one JPEG, PNG, WAV or MP3 up to 20 MiB from your encounter. Substitute your local file path and the actual observation date. The example leaves the species open.

```sh
inat-agent draft observation '{"observed_on":"2026-06-14","media":"/absolute/path/to/my-pond.wav","description":"A low call repeated three times beside the dock.","geoprivacy":"private"}'
```

Use `species_guess` for a name you can support. Set `captive` to `true` for a captive animal or cultivated plant. You can omit it when uncertain. A verifiable observation needs an accurate location, supplied as a pair of `latitude` and `longitude` values. The draft defaults to `private` geoprivacy, which withholds the coordinates from public view. Choose `obscured` or `open` deliberately. Check the description, file metadata and media itself for clues to a sensitive location. [Observation quality](https://help.inaturalist.org/en/support/solutions/articles/151000169936) · [Geoprivacy](https://help.inaturalist.org/en/support/solutions/articles/151000233080)

For a comment, open the observation and read its discussion first. Replace the example ID and wording.

```sh
inat-agent draft comment '{"observation_id":123,"body":"Was the low call at the end coming from the same animal?"}'
```

Each command returns a local draft ID. Use it with `inat-agent draft show DRAFT_ID`. To make a correction, run `inat-agent draft edit DRAFT_ID` followed by the complete replacement JSON. Commands that take JSON also accept `-` to read it from standard input.

If an older editor left a draft locked, close the other editors and check `draft show`. If the receipt is `null`, you can use the saved `data` to make a fresh draft. If a receipt exists, check its link on iNaturalist first.

A cloud agent can read the observation thread with `get_observation_discussion` and prepare a portable draft with `prepare_contribution`. Its `input` is the JSON for your local CLI. Its `web_url` opens the native uploader or the exact observation thread. Keep exact coordinates and media with you when working in a shared chat.

For a follow-up session, try “Look at my five most recent Needs ID observations under my public username. Which ones have a question I could answer from my field notes?” Give the agent your answer for one thread and review its comment draft.

## Use a signed-in Chrome tab

This uses your agent host's browser controls. The plugin supplies the draft and link. It has no Chrome extension or browser automation of its own.

1. Explicitly share the iNaturalist tab with a browser-capable agent. Open the draft's `web_url` there and check the visible signed-in username. If iNaturalist asks you to log in, do that in the tab.
2. For an upload, show the agent the original file for this encounter and have it fill the uploader. For a comment, check the observation ID against the URL and have the agent fill the comment box with the exact draft.
3. Review the displayed account, media, date, location visibility and wording as applicable, then submit that item. Open the resulting observation URL and check the posted evidence or comment. After an interruption, inspect that thread or your recent observations before trying again.

This route works with a regular iNaturalist account even when the local CLI has no OAuth app configured. The website also supports multiple views or recordings of the same encounter. [iNaturalist uploader](https://www.inaturalist.org/observations/upload)

## Sign in and post

CLI posting requires an approved iNaturalist OAuth app. Use the signed-in browser route above if your installation has no app configured.

1. Run `inat-agent account login` in your own terminal. Open its authorization URL on that same computer, sign in to iNaturalist and authorize the app. iNaturalist returns control to the local CLI. Credentials belong in that browser flow.
2. Run `inat-agent account status` to verify your username and session expiration. Sessions generally last 24 hours. Repeat login to renew. `inat-agent account logout` removes the local session. [iNaturalist API authentication](https://www.inaturalist.org/pages/api+recommended+practices)
3. Run `inat-agent publish DRAFT_ID`. Check the displayed account, text, destination and any attached file. Confirm in the terminal when that individual contribution is ready.
4. Open the returned observation link to verify your comment or media. An upload can create an observation before its attachment finishes. If the outcome is unclear, check the linked observation or your recent activity before attempting another upload. Complete a missing attachment on the existing record.

If you sign out, switch accounts or let the session expire during review, the CLI stops before posting. Check the account and review the draft again. If the session changes between creating an observation and attaching its media, `draft show` gives you the existing observation link.

### Configure an installation

The operator registers a public, non-confidential application with iNaturalist after receiving permission to create API clients. Set its redirect URI to exactly `http://127.0.0.1:43827/callback` and provide the public application ID as `INAT_CLIENT_ID` in the local CLI environment. The CLI uses OAuth authorization code with PKCE. People using that client each sign in with their own iNaturalist account. [iNaturalist app registration](https://www.inaturalist.org/oauth/applications) · [OAuth and PKCE](https://www.inaturalist.org/pages/api+reference) · [iNaturalist's approval policy](https://forum.inaturalist.org/t/community-guidelines-update-re-machine-generated-content/29029)

## What belongs on the record

- Use evidence of the organism you encountered. A blurry original is valid evidence. A generated picture, a generatively sharpened bird or a recording downloaded from somebody else's observation cannot stand in for yours. [iNaturalist evidence guidance](https://help.inaturalist.org/en/support/solutions/articles/151000241387)
- An agent can help compare candidates. Choose a formal ID you can explain from the evidence, at the rank you can support. Enter it yourself on the observation page. [iNaturalist identification guidance](https://help.inaturalist.org/en/support/solutions/articles/151000170241)
- Review each observation and comment individually. Keep comments specific to the discussion. iNaturalist requires people to send direct messages manually and may suspend accounts for uncurated machine posts. [Machine-generated content policy](https://www.inaturalist.org/pages/machine_generated_content)
- Use the website to edit or delete a published contribution. Open the actual record first so you can see which evidence or discussion your change affects.

## Upstream API map

| Operation | Endpoint used by this plugin |
| --- | --- |
| Read an observation and its discussion | Anonymous `GET /v2/observations` on `api.inaturalist.org`, filtered to the observation ID. The discussion tool requests the comments and identifications fields. |
| Sign in with PKCE | On `www.inaturalist.org`, `GET /oauth/authorize`, then `POST /oauth/token`, then `GET /users/api_token` using the OAuth access token. |
| Verify the contributor | Authenticated `GET /v1/users/me` on `api.inaturalist.org`. The remaining calls in this table use that same API host. |
| Post one reviewed comment | `POST /v1/comments` with the comment body, `parent_type: Observation` and the observation's numeric `parent_id`. |
| Create one observation | `POST /v1/observations` with an `observation` object. The draft ID supplies its UUID. |
| Attach original evidence | Multipart `POST /v1/observation_photos` or `POST /v1/observation_sounds`, with `file` and the new observation ID. |

The official API references document the public projections and write schemas. For sound uploads consult the official JavaScript client and the v1 server controller as well. [v2 API](https://api.inaturalist.org/v2/docs/) · [v1 API](https://api.inaturalist.org/v1/docs/) · [iNaturalist JavaScript SDK](https://github.com/inaturalist/inaturalistjs) · [Sound upload implementation](https://github.com/inaturalist/inaturalistjs/blob/main/lib/endpoints/observation_sounds.js) · [v1 sound controller](https://github.com/inaturalist/iNaturalistAPI/blob/main/lib/controllers/v1/observation_sounds_controller.js)

For another example of a community MCP focused on read-only research, cyanheads' server searches sightings, reads identification threads and compares look-alike taxa. [cyanheads/inaturalist-mcp-server](https://github.com/cyanheads/inaturalist-mcp-server)
