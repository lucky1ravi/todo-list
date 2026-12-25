# Running the product on AWS

These files describe everything the product needs on AWS: a private bucket for the page's files, and CloudFront in front of it. Nothing is created until a person runs `terraform apply`.

## What it costs

With little traffic, close to nothing: you pay for the stored files and for what people download, and CloudFront has a free monthly amount. Check the AWS Pricing Calculator before you say yes. There is no web firewall here, because there is no server to protect. If you want one, it costs extra each month.

## What you get

- HTTPS only, with AWS's free address, and safety headers.
- A bucket that nobody can read but CloudFront, encrypted, with older versions kept.
- Releases from GitHub without any stored AWS key.
- A mail to `budget_email` when a month's AWS cost passes 5 US$. The limit counts the whole
  account, so give the address for staging or production, and leave the other empty (`""`).

## Set it up (once for each of staging and production)

You need Terraform 1.9 or newer and the AWS CLI, signed in to your AWS account.

1. Make an S3 bucket for Terraform's notes, with versioning on and no public access.
2. `gh api repos/OWNER/NAME/actions/oidc/customization/sub` and copy `sub_claim_prefix`.
3. Copy `example.tfvars` to `staging.tfvars` and fill it in. Set `create_github_provider = false` if your AWS account already trusts GitHub.
4. `terraform init -backend-config="bucket=YOUR-BUCKET" -backend-config="key=NAME/staging.tfstate"`
5. `terraform apply -var-file=staging.tfvars`. Read the list, then answer yes.
6. In GitHub, under Settings, Environments, make `staging` (and `production`) with these variables from the outputs: `AWS_REGION`, `AWS_RELEASE_ROLE`, `AWS_BUCKET`, `AWS_DISTRIBUTION` and `PRODUCT_URL`.
7. Actions, Release, Run workflow.

## Sign-off before production

Production takes only a version that ran on staging and passed UAT:

1. Release the version to `staging`.
2. A person tries it at the staging address.
3. Actions, **UAT sign-off**, Run workflow: give the full commit, **passed** or **failed**, and
   one line on what was tried. GitHub keeps who signed, on the commit itself.
4. Release the same commit to `production`.

To release without it, set the variable `SKIP_UAT` to `true` in the `production` environment.

A staging release that succeeds marks its commit `staging`, and both checks look for that
mark. To go back, release an earlier commit that has it, or revert the change on `main` and
release the new commit the same way.

## What every release also does

- **List of parts (SBOM):** the run keeps `parts-<commit>` for 90 days, a CycloneDX list of the
  packages in your code. It doesn't list the operating system inside the image.
- **Scan of staging:** after a release to `staging`, a scanner (OWASP ZAP, passive checks only)
  looks at the running product and keeps `scan-report`. A serious finding fails the release, so
  production refuses that version. To release without the scan, set the variable `SKIP_SCAN`
  to `true`. It doesn't log in, and it is no replacement for a penetration test by people.
