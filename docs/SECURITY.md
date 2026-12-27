# Flowonline2 Security Policy

## Supported Versions

Security updates are applied to the latest release only. Older beta releases are not actively patched; please upgrade to the most recent version from the [Releases](https://github.com/PiBOH/flowonline2/releases) page.

| Version | Supported |
| :--- | :--- |
| Latest release | ✅ Yes |
| Older beta releases | ❌ No |

## Reporting a Vulnerability

Flowonline2 is a static, client-side web application. It stores no user data on any server and runs entirely in the browser, which reduces the attack surface. If you still find a security issue:

1. **Do not open a public issue.** Report it privately so it can be fixed before disclosure.
2. Send a detailed description to the maintainer **PiBOH** through the repository's private security advisory form: **https://github.com/PiBOH/flowonline2/security/advisories/new**
3. Include the version, the affected file/URL, steps to reproduce, and any proof-of-concept.

## Disclosure Policy

- We will acknowledge your report within **2 weeks**.
- We aim to release a fix and a public advisory as soon as a patch is ready.
- We ask you to keep the issue private until the fix is published.

## Scope

In scope: the web application itself, its parser, interpreter, and export/generation utilities (SVG, PNG, PDF).

Out of scope: third-party services the application links to, browser extensions, and your local environment configuration.
