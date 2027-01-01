require 'test_helper'

class SecurityMaintenanceTest < ActionDispatch::IntegrationTest
  def user(email, first_name: 'Sample')
    User.create!(email: email, first_name: first_name, last_name: 'Viewer',
                 password: 'sample-password')
  end

  def video(owner, title: 'A playable demo', description: 'Some description')
    record = owner.videos.build(title: title, description: description)
    record.video.attach(io: StringIO.new(file_fixture('viewtube-sample.webm').binread),
                        filename: 'viewtube-sample.webm', content_type: 'video/webm')
    record.save!
    record
  end

  def log_in(owner)
    post api_session_path, params: { user: { email: owner.email, password: 'sample-password' } }
    assert_response :success
  end

  test 'public user API omits private emails and credentials; login owns its email' do
    owner = user('privacy-owner@example.test')
    viewer = user('privacy-viewer@example.test')
    get api_users_path
    assert_response :success
    refute response.parsed_body.fetch(owner.id.to_s).key?('email')
    refute_includes response.body, owner.email
    get api_user_path(owner)
    assert_response :success
    refute response.parsed_body.key?('email')
    refute response.parsed_body.key?('session_token')
    refute response.parsed_body.key?('password_digest')
    log_in(viewer)
    assert_equal viewer.email, response.parsed_body.fetch('email')
    get api_user_path(owner)
    refute response.parsed_body.key?('email')
    get api_user_path(viewer)
    assert_equal viewer.email, response.parsed_body.fetch('email')
  end

  test 'login identifier validates email format without revealing account existence' do
    existing = user('identifier-existing@example.test')
    [existing.email, 'identifier-unknown@example.test'].each do |email|
      get api_identifier_path, params: { identifier: { identifier: email } }
      assert_response :success
      assert_equal true, response.parsed_body.fetch('identifier')
    end
    get api_identifier_path, params: { identifier: { identifier: 'bad-email' } }
    assert_response :success
    assert_equal false, response.parsed_body.fetch('identifier')
    [existing.email, 'identifier-unknown@example.test'].each do |email|
      post api_session_path, params: { user: { email: email, password: 'wrong-pass' } }
      assert_response :unauthorized
      assert_equal ['Email or password is incorrect.'], response.parsed_body
    end
    post api_session_path
    assert_response :bad_request
  end

  test 'script data in a user name is escaped on the signed-in page' do
    attacker = user('xss@example.test', first_name: '</script><script>alert(1)</script>')
    log_in(attacker)
    get root_path
    assert_response :success
    script = css_select('#bootstrap-current-user').first
    assert script
    refute_includes response.body, '</script><script>alert(1)</script>'
    assert_includes script.text, '\u003c/script\u003e'
    json_text = script.text.sub(/\A\s*window\.currentUser\s*=\s*/, '').sub(/;\s*\z/, '')
    assert_equal attacker.first_name, JSON.parse(json_text).fetch('first_name')
  end

  test 'write endpoints reject anonymous visitors and unknown resources' do
    owner = user('write-owner@example.test')
    record = video(owner)
    comment = record.comments.create!(user: owner, body: 'Keep this')

    assert_no_difference(['Video.count', 'Comment.count', 'Like.count', 'View.count']) do
      post api_videos_path, params: { title: 'Unauthenticated', description: 'Nope' }
      assert_response :unauthorized
      post api_video_comments_path(record), params: { body: 'Nope' }
      assert_response :unauthorized
      delete api_comment_path(comment)
      assert_response :unauthorized
      post api_video_likes_path(record), params: { like: { is_dislike: false } }
      assert_response :unauthorized
      delete api_video_path(record)
      assert_response :unauthorized
      # Watching anonymously stays functional but does not create a view.
      post api_video_views_path(record)
      assert_response :success
    end

    log_in(owner)
    get api_video_path(-1)
    assert_response :not_found
    post api_video_comments_path(-1), params: { body: 'Nope' }
    assert_response :not_found
    post api_video_likes_path(-1), params: { like: { is_dislike: false } }
    assert_response :not_found
    post api_video_views_path(-1)
    assert_response :not_found
    delete api_video_path(-1)
    assert_response :not_found
  end

  test 'only the owner can delete videos and comments and dependent records are removed' do
    owner = user('delete-owner@example.test')
    visitor = user('delete-visitor@example.test')
    record = video(owner)
    comment = record.comments.create!(user: owner, body: 'Owner comment')
    record.likes.create!(creator: visitor, is_dislike: false)
    record.views.create!(user: visitor)

    log_in(visitor)
    assert_difference('Comment.count', 1) do
      post api_video_comments_path(record), params: { body: 'Visitor comment', user_id: owner.id }
      assert_response :created
      assert_equal visitor.id, response.parsed_body.fetch('user_id')
    end
    created = Comment.find(response.parsed_body.fetch('id'))
    assert_no_difference('Comment.count') do
      post api_video_comments_path(record), params: { body: 'x' * 2001 }
      assert_response 422
    end
    delete api_comment_path(created)
    assert_response :success
    delete api_video_path(record)
    assert_response :forbidden
    delete api_comment_path(comment)
    assert_response :forbidden
    assert Video.exists?(record.id)
    assert Comment.exists?(comment.id)

    log_in(owner)
    delete api_comment_path(comment)
    assert_response :success
    assert_not Comment.exists?(comment.id)
    replacement = record.comments.create!(user: visitor, body: 'Dependent comment')
    assert_difference(['Video.count', 'Comment.count', 'Like.count', 'View.count'], -1) do
      delete api_video_path(record)
      assert_response :success
      assert_equal record.id, response.parsed_body.fetch('id')
    end
    assert_not Comment.exists?(replacement.id)
  end

  test 'upload requires a real allowed video and ignores forged owner fields' do
    owner = user('upload-owner@example.test')
    attacker = user('upload-other@example.test')
    log_in(owner)
    assert_no_difference(['Video.count', 'ActiveStorage::Blob.count']) do
      post api_videos_path, params: { title: 'No attachment', description: 'Missing file' }
      assert_response 422
      post api_videos_path, params: { title: 'Forged type', description: 'Not video',
                                     video: fixture_file_upload('not-a-video.txt', 'video/mp4') }
      assert_response 422
    end

    assert_difference('Video.count', 1) do
      post api_videos_path, params: { title: 'Actual upload', description: 'Real fixture',
                                     creator_id: attacker.id,
                                     video: fixture_file_upload('viewtube-sample.webm', 'video/webm', :binary) }
      assert_response :created
    end
    uploaded = Video.find_by!(title: 'Actual upload')
    assert_equal owner.id, uploaded.creator_id
    assert_equal 'video/webm', uploaded.video.blob.content_type
  end

  test 'likes correctly toggle and views stay unique without exposing viewer identity' do
    owner = user('reaction-owner@example.test')
    viewer = user('reaction-viewer@example.test')
    record = video(owner)
    log_in(viewer)

    post api_video_likes_path(record), params: { like: { is_dislike: false, creator_id: owner.id } }, as: :json
    assert_response :success
    assert_equal 'false', response.parsed_body.fetch('video').fetch(record.id.to_s).fetch('currentUserDislikes')
    assert_equal viewer.id, record.likes.sole.creator_id

    post api_video_likes_path(record), params: { like: { is_dislike: true } }, as: :json
    assert_response :success
    assert record.likes.sole.is_dislike
    assert_equal 'true', response.parsed_body.fetch('video').fetch(record.id.to_s).fetch('currentUserDislikes')

    post api_video_likes_path(record), params: { like: { is_dislike: true } }, as: :json
    assert_response :success
    assert_empty record.likes
    assert_equal 'nothing', response.parsed_body.fetch('video').fetch(record.id.to_s).fetch('currentUserDislikes')

    assert_difference('View.count', 1) do
      2.times do
        post api_video_views_path(record)
        assert_response :success
      end
    end
    get api_video_path(record)
    assert_response :success
    assert_equal 1, response.parsed_body.fetch('views').size
    refute response.parsed_body.fetch('views').values.first.key?('user_id')
  end

  test 'likes reject invalid CSRF and accept the real token from the rendered page' do
    previous = ApplicationController.allow_forgery_protection
    owner = user('csrf-owner@example.test')
    record = video(owner)
    log_in(owner)
    ApplicationController.allow_forgery_protection = true

    get root_path
    assert_response :success
    token = css_select('meta[name="csrf-token"]').first['content']
    assert token.present?

    assert_no_difference('Like.count') do
      post api_video_likes_path(record), params: { like: { is_dislike: false } }
      assert_response 422
    end

    assert_difference('Like.count', 1) do
      post api_video_likes_path(record), params: { like: { is_dislike: false } },
           headers: { 'X-CSRF-Token' => token }
      assert_response :success
    end
  ensure
    ApplicationController.allow_forgery_protection = previous
  end

  test 'search is case-insensitive, literal, user-scoped and excludes orphan videos' do
    owner = user('search-owner@example.test')
    other = user('search-other@example.test')
    first = video(owner, title: 'First Sample')
    second = video(other, title: 'Other sample')
    owner.videos.create!(title: 'Orphan sample', description: 'No attachment')

    get api_videos_path, params: { search: 'SAMPLE' }
    assert_response :success
    assert_equal [first.id.to_s, second.id.to_s].sort, response.parsed_body.keys.sort
    get api_user_videos_path(owner), params: { search: 'sample' }
    assert_response :success
    assert_equal [first.id.to_s], response.parsed_body.keys
    get api_videos_path, params: { search: '%' }
    assert_response :success
    assert_equal({}, response.parsed_body)
  end

  test 'public demo blocks all mutation including direct uploads but still renders and serves media' do
    previous = ENV['VIEWTUBE_READ_ONLY_DEMO']
    owner = user('demo-owner@example.test')
    record = video(owner)
    log_in(owner)
    ENV['VIEWTUBE_READ_ONLY_DEMO'] = '1'

    get root_path
    assert_response :success
    assert_includes response.body, 'window.viewtubeReadOnlyDemo = true'
    get api_videos_path
    assert_response :success
    get api_video_path(record)
    assert_response :success
    url = response.parsed_body.fetch('video').fetch(record.id.to_s).fetch('videoUrl')
    get url
    assert_response :redirect
    follow_redirect!
    assert_response :success
    assert_equal 'video/webm', response.media_type

    assert_no_difference(['User.count', 'Video.count', 'Comment.count', 'Like.count', 'View.count', 'ActiveStorage::Blob.count']) do
      post api_users_path
      assert_response :forbidden
      post api_session_path
      assert_response :forbidden
      delete api_session_path
      assert_response :forbidden
      post api_videos_path
      assert_response :forbidden
      delete api_video_path(record)
      assert_response :forbidden
      post api_video_comments_path(record), params: { body: 'Nope' }
      assert_response :forbidden
      post api_video_likes_path(record), params: { like: { is_dislike: false } }
      assert_response :forbidden
      post api_video_views_path(record)
      assert_response :forbidden
      post '/rails/active_storage/direct_uploads', as: :json
      assert_response :forbidden
    end
  ensure
    previous.nil? ? ENV.delete('VIEWTUBE_READ_ONLY_DEMO') : ENV['VIEWTUBE_READ_ONLY_DEMO'] = previous
  end
end
