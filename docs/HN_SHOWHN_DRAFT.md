# Hacker News "Show HN" Draft - MergeEcho

**Title suggestion**:
Show HN: MergeEcho – AI release notes from merged PRs with source evidence

**Description**:

Hi HN,

After maintaining open source and internal projects, we kept running into the same pain: turning merged pull requests into clear release notes that users and customers actually understand.

We built MergeEcho to automate this:

- GitHub App listens for merged PRs
- Extracts changes using PR data + commits + diffs + linked issues
- Assigns user impact scores and AI confidence
- Runs automatic Quality Gates (sensitive info, breaking changes, missing evidence)
- You review, edit, and publish to a clean public changelog + RSS feed

Everything stays linked back to the original evidence so there's no guessing.

**Free tools** (no login): 
- AI Release Notes Generator
- PR to Release Notes
- Conventional Commits to Changelog

We're currently in late beta / pre-launch. Would love feedback on:
- The quality of generated notes
- The editor + quality gate UX
- Pricing and limits

Live site: https://mergeecho.com (or your domain)

Repo / more: (add if open sourcing parts)

Thanks for checking it out!

**Tips for HN**:
- Post in morning (US time)
- Be active in comments first hour
- Prepare to answer "how does it compare to X"
- Link to demo video or changelog examples

**Possible comments to seed**:
- "We use it internally for 3 projects already..."
- "The key was combining AI with strict evidence requirements + human approval"
- Link to blog post if you write one about the journey
