variable "product" {
  description = "Short name used for every resource, in small letters."
  type        = string
  default     = "todo-list"
  validation {
    condition     = can(regex("^[a-z][a-z0-9-]{1,20}$", var.product))
    error_message = "Use 2 to 21 small letters, numbers or hyphens."
  }
}

variable "environment" {
  description = "staging or production."
  type        = string
  validation {
    condition     = contains(["staging", "production"], var.environment)
    error_message = "environment is staging or production."
  }
}

variable "region" {
  type    = string
  default = "ap-south-1"
}

variable "github_subject" {
  description = <<-TEXT
    How GitHub names this product's repository when it asks AWS for access. Only it may
    release. Get it with: gh api repos/OWNER/NAME/actions/oidc/customization/sub
    and copy sub_claim_prefix. For newer repositories it carries numbers, such as
    repo:owner@123/name@456; for older ones it is repo:owner/name.
  TEXT
  type        = string
  validation {
    condition     = can(regex("^repo:[^/*]+/[^:*]+$", var.github_subject))
    error_message = "Copy sub_claim_prefix: it starts with repo: and has no * in it."
  }
}

variable "create_github_provider" {
  description = "false when your AWS account already trusts GitHub."
  type        = bool
  default     = true
}

variable "budget_email" {
  description = "Gets a mail when a month costs more than 5 US$. Leave empty only if the account already has a budget alert."
  type        = string
}
