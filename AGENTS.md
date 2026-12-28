# Commit messages

Use Conventional Commits 1.0.0 for commits and pull request titles. Before creating a commit
or a squash commit, pass the full message on standard input to `npm --prefix .github/commitlint run --silent lint:commit`.
Run `npm --prefix .github/commitlint ci --ignore-scripts` first if dependencies are missing.

Choose the type for the actual change. The scope is optional. Write a short imperative subject in English, without a final
period. Aim for 72 characters in the subject and use a body only when it adds needed context. For breaking changes, use
`!` and explain the impact in a `BREAKING CHANGE:` footer.

When squashing, use the conventional PR title as the final commit subject and preserve
relevant footers from the original message. For substantial Codex contributions, add
`Co-authored-by: Codex <codex@openai.com>` once, separated by a blank line from the subject or body.
