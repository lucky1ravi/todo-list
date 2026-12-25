output "address" {
  value = "https://${aws_cloudfront_distribution.page.domain_name}"
}

output "release_role" {
  description = "Put this in the repository variable AWS_RELEASE_ROLE of the environment."
  value       = aws_iam_role.release.arn
}

output "bucket" {
  description = "Put this in the variable AWS_BUCKET."
  value       = aws_s3_bucket.page.bucket
}

output "distribution" {
  description = "Put this in the variable AWS_DISTRIBUTION."
  value       = aws_cloudfront_distribution.page.id
}
