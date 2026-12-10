# Where the workflows came from

People have already done the hard part. They went outside, waited around, recorded something and shared it. These tools keep enough of that trail for someone else to check the answer.

## Four ways to use the data

| Question | Source | What to take home |
| --- | --- | --- |
| What did someone record on this date? | [iNaturalist API v2](https://api.inaturalist.org/v2/docs/) and its [open-source implementation](https://github.com/inaturalist/iNaturalistAPI) | A small field projection, observation link, retrieval timestamp and grade. The plugin uses the public v2 interface. |
| Can I reuse this picture or sound? | [iNaturalist's licensing guide](https://help.inaturalist.org/en/support/solutions/articles/151000175695) and the asset page | A separate license and credit for each asset. CC0 is a public-domain dedication. Many other records have conditions or all rights reserved. |
| Can I get a large set of images? | [iNaturalist's open-data launch article](https://www.inaturalist.org/blog/49564-inaturalist-licensed-observation-images-in-the-amazon-open-data-sponsorship-program) and [AWS dataset](https://registry.opendata.aws/inaturalist-open-data/) | Use the bulk image collection and its metadata. Image licenses vary. Follow the [dataset documentation](https://github.com/inaturalist/inaturalist-open-data). |
| How do I cite the records behind a paper? | [GBIF dataset](https://doi.org/10.15468/ab3s5x) and [iNaturalist API practices](https://www.inaturalist.org/pages/api+recommended+practices) | Download the eligible subset with its own DOI. Use an iNaturalist export for records absent from GBIF. Record your filters. |

The field-study skill treats an observation as a report. Observer effort, site access and the review process affect counts. For research design, see [Guidelines and best practices for the scientific use of global iNaturalist data](https://doi.org/10.1093/biosci/biag135) and [Observing the Observers](https://academic.oup.com/bioscience/article/71/11/1179/6357804).

## Work that shaped this plugin

- **Animal Mode** needed to resolve an animal name, look in a named region, widen a quiet date window once and keep the original scope visible. The field-guide skill carries that behavior into chat. [ShaneNeeley.com](https://www.shaneneeley.com/)
- **Eat Play Relax Sleep** needed a specific sound, permission to use it, and a passage where somebody actually heard the animal. The media skill and the bullfrog film keep those three decisions visible. [EPRS](https://github.com/Shane-Neeley/eat-play-relax-sleep) · [Film credits](credits.md)
- **Field guides in Maui, the Pacific Northwest and Los Cóbanos** needed cached species cards, bilingual place context, careful photo credits and dated evidence for visitors. A prior observation can start a conversation about a place. Access and trail conditions still come from the local operator or park. The Pacific Northwest guide also used a shared client for its regional summary and alerts.
- **Regional scouting** compared a focal organism with a broader group across the same dates. The field-study workflow keeps the denominator, query links and sampling caveats. Classroom projects add a different requirement: it should be possible to discuss the whole outing without listing the students.

## Other tools worth knowing

[pyinaturalist](https://github.com/pyinat/pyinaturalist) offers a Python API client. [cvsouth/inaturalist-mcp](https://github.com/cvsouth/inaturalist-mcp) and [cyanheads/inaturalist-mcp-server](https://github.com/cyanheads/inaturalist-mcp-server) are independent MCP implementations. This project puts the media credit, a field-tested workflow and the same query in a shell or an agent at the center of its design.

We borrowed design ideas from the way other projects teach their tools. Slack and Stripe pair agent tools with task-specific instructions. Ramp and Atlassian make access scope visible. Google documents how to connect a client and enumerate tools. OpenAI's MCP guide and Anthropic's tool-design article informed our small catalog and reproducible workflow tests. [Slack](https://docs.slack.dev/) · [Stripe](https://docs.stripe.com/mcp) · [Ramp](https://support.ramp.com/ramp-mcp/) · [Atlassian](https://support.atlassian.com/atlassian-ai-gateway/docs/get-started-with-the-atlassian-remote-mcp-server/) · [Google Workspace](https://developers.google.com/workspace/guides/configure-mcp-servers) · [OpenAI](https://developers.openai.com/api/docs/guides/tools-connectors-mcp) · [Anthropic](https://www.anthropic.com/research/writing-tools-for-agents)
