# SPDX-License-Identifier: Apache-2.0
# Copyright 2026 Krishna Das
# See NOTICE at the repository root.

variable "bucket_name" {
  type        = string
  description = "Name of the private bucket."
}

variable "region" {
  type        = string
  description = "AWS region for the bucket."
  default     = "us-east-1"
}

variable "key_prefix" {
  type        = string
  description = "Key prefix the application role may use."
  default     = "files"
}

variable "encryption" {
  type        = string
  description = "sse-s3 uses AES256. sse-kms uses a customer key."
  default     = "sse-s3"

  validation {
    condition     = contains(["sse-s3", "sse-kms"], var.encryption)
    error_message = "encryption must be sse-s3 or sse-kms."
  }
}

variable "kms_key_arn" {
  type        = string
  description = "Existing KMS key. Empty creates a key when encryption is sse-kms."
  default     = ""
}

variable "uploader_origins" {
  type        = list(string)
  description = "Browser origins allowed to PUT and GET objects."
  default     = ["http://127.0.0.1:5173"]
}

variable "abort_multipart_days" {
  type        = number
  description = "Days before an unfinished multipart upload is aborted."
  default     = 7
}

variable "tmp_expiration_days" {
  type        = number
  description = "Days before objects under the tmp prefix expire."
  default     = 1
}
