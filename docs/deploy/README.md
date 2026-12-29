# Deployment notes

The deployment mechanisms are inherited and renamed to the independent `starter` namespace. They include local/dev Compose, production/bootstrap overrides, Nginx/TLS, paired database/object backups, rollback, optional monitoring, and the portable bundle helpers in `deploy/template/`.

No live configuration, certificates, tokens, source data or production operational records are included. `deploy/production.config.example` is an example only. Never use another application's runtime config or volumes.

Before production:

1. Set your own image repository and registry account in `deploy/starter-deploy-root.sh`, or export a bundle with `deploy/template/bootstrap.sh --app yourapp --repository your-org/yourapp --domain your-domain` and follow the template README.
2. Configure your own VPS, domain, TLS email/certificate and SMTP. Review `compose.prod.yaml`, Nginx templates and the generated runtime config.
3. Configure GitHub deployment variables/secrets only for your own server. `DEPLOY_ENABLED` and `MONITORING_ENABLED` remain opt-in.
4. Replace example monitoring origins, targets and hostnames before enabling monitoring. Python with OpenSSL/scrypt support is required for monitoring account passwords.
5. Validate Compose, run deployment tests and perform a separate deployment/backup/restore trial on your own host. Local code checks do not establish production readiness.

Run deployment checks without printing runtime secrets:

```sh
bash -n deploy/*.sh
python3 -B -m unittest discover -s deploy/tests -v
PYTHONPATH=deploy/monitoring python3 -B -m unittest discover -s deploy/monitoring/tests -v
python3 -B -m unittest discover -s deploy/template/tests -p 'test_*.py' -v
docker compose --env-file deploy/production.config.example -f compose.yaml -f compose.prod.yaml config --quiet
```

The initial repository has no commits. Portable exports record `source_sha: uncommitted` until the first commit; the generated file manifest still records the exported contents. Production image releases use an actual commit SHA.
