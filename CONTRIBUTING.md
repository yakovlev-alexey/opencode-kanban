# Contributing

Start with [`DEVELOPMENT.md`](DEVELOPMENT.md). It defines the supported OpenCode baseline, local checkout layout, verification commands, artifact regeneration, and upstream upgrade process.

For a behavior change:

1. create a branch in this repository;
2. run `./scripts/setup-dev.sh`;
3. edit the runnable checkout under `work/opencode`;
4. update focused/E2E tests and the design specification when semantics change;
5. run `./scripts/verify-dev.sh --full --e2e` as appropriate;
6. run `./scripts/refresh-release.sh`;
7. review and commit source, patch, metadata, tests, and documentation together;
8. open a pull request into `main`.

Do not commit `work/`, dependency directories, test reports, credentials, or OpenCode local persistence data. Do not relax the pinned-baseline check to make a conflicted patch apply fuzzily.
