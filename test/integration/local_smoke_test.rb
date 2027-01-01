require 'test_helper'

class LocalSmokeTest < ActionDispatch::IntegrationTest
  test 'home page serves the React entry point' do
    get root_path

    assert_response :success
    assert_select '#root'

    scripts = css_select('script[src]')
    application_script = scripts.find { |script| script['src'].include?('/assets/application') }
    assert application_script, 'Expected the Rails application JavaScript bundle'

    get application_script['src']

    assert_response :success
    assert_includes response.body, 'window.currentUser'
  end

  test 'known frontend GET paths directly render the React shell' do
    %w[/signin /login /signup /search?q=sample /upload /videos/42].each do |path|
      get path
      assert_response :success, "Expected the shell for #{path}"
      assert_select '#root'
      assert_equal 'text/html', response.media_type
    end
  end

  test 'frontend routes do not swallow unknown server paths or writes' do
    %w[/api/unknown /assets/unknown.css /rails/active_storage/unknown /unknown /videos/invalid /login.json /videos/42.json].each do |path|
      begin
        get path
        assert_response :not_found, "Unexpected shell route for #{path}"
        refute_includes response.body, 'id="root"'
      rescue ActionController::RoutingError
        # Test mode raises missing routes rather than formatting the HTTP 404.
        assert true
      end
    end
    assert_raises(ActionController::RoutingError) { post '/login' }
  end

  test 'a user can sign up, sign out, and sign back in' do
    credentials = {
      email: 'smoke-user@example.test',
      password: 'local-smoke-password'
    }

    post api_users_path, params: { user: credentials.merge(first_name: 'Smoke', last_name: 'Test') }
    assert_response :success
    user_id = response.parsed_body.fetch('id')

    delete api_session_path
    assert_response :success

    post api_session_path, params: { user: credentials }
    assert_response :success
    assert_equal user_id, response.parsed_body.fetch('id')
  end

  test 'a user can upload, search for, and retrieve a local video' do
    post api_users_path, params: {
      user: {
        first_name: 'Video', last_name: 'Uploader',
        email: 'smoke-uploader@example.test', password: 'local-smoke-password'
      }
    }
    assert_response :success

    post api_videos_path, params: {
      title: 'Smoke test local upload',
      description: 'A playable fixture',
      video: fixture_file_upload('viewtube-sample.webm', 'video/webm', :binary)
    }
    assert_response :success
    video_id = response.parsed_body.fetch('video').keys.fetch(0)

    get api_videos_path, params: { search: 'smoke test local' }
    assert_response :success
    assert_equal 'Smoke test local upload', response.parsed_body.fetch(video_id).fetch('title')

    get api_video_path(video_id)
    assert_response :success
    url = response.parsed_body.fetch('video').fetch(video_id).fetch('videoUrl')

    get url
    assert_response :redirect
    disk_url = response.location
    follow_redirect!
    assert_response :success
    assert_equal 'video/webm', response.media_type
    clip = file_fixture('viewtube-sample.webm').binread
    assert_equal clip, response.body.b

    get disk_url, headers: { 'Range' => 'bytes=0-15' }
    assert_response :partial_content
    assert_equal clip.byteslice(0, 16), response.body.b
  end
end
