---
name: inaturalist-contribute
description: Draft one iNaturalist observation from someone's own encounter, with or without media, or help them reply to a specific observation for individual review.
---

> “I heard three low croaks at dusk by the pond. I have no recording and no idea who did it. Can I log that?”

iNaturalist requires a person to curate each observation, identification and comment. Accounts that publish unreviewed machine-generated content can be suspended. Prepare one contribution from the person's own evidence and words. Decline bulk posting and automated replies. The account holder reviews the exact item and submits it in their browser or terminal. [iNaturalist's machine-generated content policy](https://www.inaturalist.org/pages/machine_generated_content)

**No photo or sound?** A firsthand observation can still be [Casual grade](https://help.inaturalist.org/en/support/solutions/articles/151000169929-are-observations-required-to-have-images-or-sounds-). Draft “I heard three low croaks by the pond at dusk.” Leave the ID blank. Confirm the local date and have the person choose location privacy in the [web uploader](https://www.inaturalist.org/observations/upload) using [Add](https://help.inaturalist.org/en/support/solutions/articles/151000192921-how-to-make-an-observation). Skip the file-based tools. Never invent evidence.

**Browser only.** Skip the tool and terminal steps below. For an upload, draft a description from the person's original evidence, observed date and notes. Flag missing facts and location privacy choices. Link the [official uploader](https://www.inaturalist.org/observations/upload) so the person can attach the original file and enter the details themselves. For a comment, open the supplied observation, read the visible discussion and draft the person's specific question. Return the draft and exact observation link. Leave review and submission to the account holder.

**Optional tools.** Use the iNaturalist MCP tools or `inat-agent TOOL JSON` if installed. [CLI and MCP setup](https://github.com/Shane-Neeley/inaturalist-agent/blob/main/docs/setup.md)

1. For an upload, use one original photo or recording of the organism the person encountered. Take the date and description from their notes. Use a taxon only at a rank they can independently recognize. Keep an uncertain species open. Check location privacy and details visible in the photo, recording or notes.
2. For a comment, resolve the supplied observation link or ID with `get_observation`. Read `get_observation_discussion` for context and open the observation page if the thread is incomplete. Preserve the person's question and wording. Focus on a specific feature they noticed.
3. Call `prepare_contribution` with `kind` and the individual fields. By default, return the draft and its `web_url`. Only fill a form when asked in a tab the person explicitly shared. Verify the visible account and, for comments, the observation ID. Leave the form open for the person to check and submit.
4. For the terminal route, pass the returned `input` JSON to `inat-agent draft observation` or `inat-agent draft comment` on the machine holding the original file. Give the person its local ID and `inat-agent publish DRAFT_ID` to review and submit it. Keep precise coordinates, original media and credentials on their machine when using a shared agent.
5. Verify the resulting observation URL and the expected media or comment. On an interrupted submission, check the observation or account activity before trying again. People add formal IDs and send direct messages themselves on iNaturalist. [Browser and CLI examples](https://github.com/Shane-Neeley/inaturalist-agent/blob/main/docs/contributing-observations.md)

Try “I recorded something croaking beside the dock. Draft the observation from my WAV and my field notes. All I can vouch for is frog.”
