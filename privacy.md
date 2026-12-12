# iNaturalist Agent privacy

iNaturalist Agent is an independent open-source project by Shane Neeley. The field skills and local MCP server have no project-operated analytics or account service.

**Field Skills for iNaturalist** is the skills-only edition. Drafts and records you supply stay in the agent host’s workflow. The skills have no separate storage, developer-operated backend or posting tools. Manage saved conversations and uploaded files through your host’s retention and deletion controls. Web lookups use the host's web tools and the sites you visit. Keep private locations and contact details out of searches and public support issues.

Public searches send the requested filters or observation ID to iNaturalist. Your agent host receives the results and handles your conversation under its own policies. If an operator hosts the MCP server, queries also pass through that operator’s service. Keep exact locations, original media, private field notes and credentials on your own device when using shared agents. [iNaturalist privacy policy](https://www.inaturalist.org/pages/privacy)

The optional local CLI stores account session data and contribution drafts on your computer. Browser authorization happens on iNaturalist. When you confirm a contribution, the CLI sends the reviewed text or original file, including embedded metadata, to iNaturalist. The command `inat-agent account logout` removes the local account session. Drafts and posting receipts have their own local storage. [Account guide](https://github.com/Shane-Neeley/inaturalist-agent/blob/main/docs/contributing-observations.md)

The public field desk is hosted on GitHub Pages. Its demo loads local media assets. Following external links takes you to the linked provider. [GitHub privacy statement](https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement)

For questions about the project, use its [support page](https://github.com/Shane-Neeley/inaturalist-agent/issues). For a private matter, use the contact route in the [security policy](https://github.com/Shane-Neeley/inaturalist-agent/blob/main/SECURITY.md).
