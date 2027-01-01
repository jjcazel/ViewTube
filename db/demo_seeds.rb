# frozen_string_literal: true

require "digest/md5"
require "stringio"

unless Rails.env.production? && ENV["VIEWTUBE_READ_ONLY_DEMO"] == "1"
  abort("Demo seeding requires production read-only demo mode.")
end
unless ActiveStorage::Blob.service.is_a?(ActiveStorage::Service::DiskService) &&
       ActiveStorage::Blob.service.name.to_s == "local"
  abort("Demo seeding requires local Disk Active Storage; it never writes to AWS.")
end

email = "viewtube-sample@example.test"
title = "ViewTube sample clip"
description = "A short animated clip bundled for local playback testing."
filename = "viewtube-sample.webm"
content_type = "video/webm"
bytes = File.binread(Rails.root.join("test", "fixtures", "files", filename))
checksum = Digest::MD5.base64digest(bytes)

Video.transaction do
  # A deploy may start before its previous instance exits. Serialize the seed
  # across instances without touching any application rows on later starts.
  ActiveRecord::Base.connection.execute("SELECT pg_advisory_xact_lock(68457272)")

  if User.where.not(email: email).exists? || Video.where.not(title: title).exists? ||
     Video.count > 1 || Comment.exists? || Like.exists? || View.exists?
    raise "Refusing to seed a non-demo database. Use a new dedicated database."
  end

  creator = User.find_by(email: email)
  video = Video.find_by(title: title)
  if creator && [creator.first_name, creator.last_name] != ["ViewTube", "Sample"]
    raise "Existing user does not match the reserved demo account."
  end

  if video
    unless creator && video.creator_id == creator.id && video.description == description &&
           video.video.attached? && ActiveStorage::Attachment.count == 1 &&
           ActiveStorage::Blob.count == 1
      raise "Existing records do not match the synthetic demo catalog."
    end
    blob = video.video.blob
  else
    if ActiveStorage::Attachment.exists? || ActiveStorage::Blob.exists?
      raise "Refusing to seed a database that already contains storage records."
    end
    creator ||= User.create!(
      email: email, first_name: "ViewTube", last_name: "Sample", password: SecureRandom.hex(24)
    )
    # Create/upload the blob before attaching it, with the input controlled by
    # the repository. A later boot must never replace this blob or its key.
    blob = ActiveStorage::Blob.create_and_upload!(
      io: StringIO.new(bytes), filename: filename, content_type: content_type, service_name: "local"
    )
    video = creator.videos.build(title: title, description: description)
    video.video.attach(blob)
    video.save!
  end

  unless blob.service_name == "local" && blob.filename.to_s == filename &&
         blob.content_type == content_type && blob.byte_size == bytes.bytesize &&
         blob.checksum == checksum
    raise "Existing demo blob does not match the bundled fixture."
  end

  # Disk files vanish while DB metadata persists. Restore only the identical
  # bytes at the existing key, never purge, replace, or rewrite an existing blob.
  if blob.service.exist?(blob.key)
    raise "Existing demo file differs from the bundled fixture." unless blob.download == bytes
  else
    blob.service.upload(blob.key, StringIO.new(bytes), checksum: checksum)
  end
end

puts "Synthetic demo catalog ready."
