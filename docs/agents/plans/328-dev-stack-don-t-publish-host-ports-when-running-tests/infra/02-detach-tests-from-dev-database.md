# Detach the tests from the dev database

In `docker-compose.yml`:

- `base_build`: add `links: []`, overriding the `ward_mysql:mysql` link merged from `base`. The service only builds the image and runs `echo done`.
- `ward_tests`: remove `ward_mysql:mysql` from `links`, keeping `ward_mysql_test:mysql_test`. Replace the comment above it, which says the dev link is repeated, with one saying the override deliberately drops the dev database.

Leave the `base` anchor alone: `ward_app` still needs the link. Leave `base_prod_build` alone too, since `ward_tests` does not depend on it.

## Files to Change
- `docker-compose.yml` — `links` of `base_build` and `ward_tests`
