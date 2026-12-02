if Rails.env.development?
  creator = User.find_or_create_by!(email: 'viewtube-sample@example.test') do |user|
    user.first_name = 'ViewTube'
    user.last_name = 'Sample'
    user.password = SecureRandom.hex(24)
  end

  video = creator.videos.find_or_create_by!(title: 'ViewTube sample clip') do |sample|
    sample.description = 'A short animated clip bundled for local playback testing.'
  end

  unless video.video.attached?
    File.open(Rails.root.join('test/fixtures/files/viewtube-sample.webm'), 'rb') do |clip|
      video.video.attach(io: clip, filename: 'viewtube-sample.webm', content_type: 'video/webm')
    end
  end
end
