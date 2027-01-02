# frozen_string_literal: true

require "digest/md5"
require "stringio"

restricted = DemoPolicy.restricted?
read_only = ENV["VIEWTUBE_READ_ONLY_DEMO"] == "1"
unless Rails.env.production? && (restricted ^ read_only)
  abort("Demo seeding requires exactly one production demo mode.")
end
unless ActiveStorage::Blob.services.fetch(:local).is_a?(ActiveStorage::Service::DiskService)
  abort("Sample seeding requires local Disk Active Storage.")
end
if restricted
  tester_password = ENV.fetch("VIEWTUBE_DEMO_TESTER_PASSWORD")
  unless tester_password.bytesize.between?(20, 72) && !tester_password.include?("\0")
    abort("Set a strong private tester password (20–72 bytes).")
  end
  unless ActiveStorage::Blob.service.name.to_s == "neon_demo"
    abort("Restricted demo requires the durable Neon storage service.")
  end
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

  creator = User.find_by(email: email)
  video = Video.find_by(title: title)
  tester = restricted ? User.find_by(email: DemoPolicy::TESTER_EMAIL) : nil
  if restricted
    unexpected_users = User.where.not(email: [email, DemoPolicy::TESTER_EMAIL]).exists?
    unexpected_videos = Video.where.not(id: [video&.id].compact).where.not(creator_id: [tester&.id].compact).exists?
    unexpected_interactions = Comment.where.not(user_id: [tester&.id].compact).exists? ||
      Like.where.not(creator_id: [tester&.id].compact).exists? ||
      View.where.not(user_id: [tester&.id].compact).exists?
    if unexpected_users || unexpected_videos || unexpected_interactions ||
       (tester && [tester.first_name, tester.last_name] != ["ViewTube", "Tester"])
      raise "Refusing to seed a non-demo database. Use a new dedicated database."
    end
  elsif User.where.not(email: email).exists? || Video.where.not(title: title).exists? ||
        Video.count > 1 || Comment.exists? || Like.exists? || View.exists?
    raise "Refusing to seed a non-demo database. Use a new dedicated database."
  end
  if creator && [creator.first_name, creator.last_name] != ["ViewTube", "Sample"]
    raise "Existing user does not match the reserved demo account."
  end

  if video
    unless creator && video.creator_id == creator.id && video.description == description &&
           video.video.attached? &&
           (restricted || (ActiveStorage::Attachment.count == 1 && ActiveStorage::Blob.count == 1))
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

  if restricted
    tester ||= User.new(email: DemoPolicy::TESTER_EMAIL, first_name: "ViewTube", last_name: "Tester")
    unless tester.persisted? && tester.is_password?(tester_password)
      # Rotating the env value invalidates the previous shared login.
      tester.password = tester_password
      tester.reset_session_token!
    end
  end
end

puts "Synthetic demo catalog ready."
