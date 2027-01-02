require "test_helper"
require "tempfile"

class RestrictedDemoTest < ActionDispatch::IntegrationTest
  setup do
    @previous_mode = ENV["VIEWTUBE_RESTRICTED_DEMO"]
    ENV["VIEWTUBE_RESTRICTED_DEMO"] = "1"
    DemoPolicy::RATE_LIMIT_STORE.clear
    @password = SecureRandom.hex(24)
    @tester = User.create!(email: DemoPolicy::TESTER_EMAIL, first_name: "ViewTube",
                           last_name: "Tester", password: @password)
    @other = User.create!(email: DemoPolicy::SAMPLE_EMAIL, first_name: "ViewTube",
                          last_name: "Sample", password: @password)
    @sample = @other.videos.build(title: "Fixture sample", description: "Sample description")
    @sample.video.attach(io: StringIO.new(file_fixture("viewtube-sample.webm").binread),
                         filename: "sample.webm", content_type: "video/webm")
    @sample.save!
  end

  teardown do
    @previous_mode.nil? ? ENV.delete("VIEWTUBE_RESTRICTED_DEMO") : ENV["VIEWTUBE_RESTRICTED_DEMO"] = @previous_mode
    DemoPolicy::RATE_LIMIT_STORE.clear
  end

  def login(user = @tester, password = @password)
    post api_session_path, params: { user: { email: user.email, password: password } }
  end

  def upload(title = "Tester upload", file = fixture_file_upload("viewtube-sample.webm", "video/webm", :binary))
    post api_videos_path, params: { title: title, description: "Synthetic clip", video: file }
  end

  test "public browsing works, registration and anonymous writes are blocked" do
    get root_path
    assert_response :success
    assert_includes response.body, "window.viewtubeRestrictedDemo = true"
    get api_videos_path
    assert_response :success
    get api_video_path(@sample)
    assert_response :success
    assert_no_difference(["User.count", "Video.count", "ActiveStorage::Blob.count", "Like.count", "Comment.count", "View.count"]) do
      post api_users_path, params: { user: { email: "outside@example.test", password: @password, first_name: "No", last_name: "Signup" } }
      assert_response :forbidden
      login(@other)
      assert_response :unauthorized
      upload
      assert_response :unauthorized
      post api_video_likes_path(@sample), params: { like: { is_dislike: false } }
      assert_response :unauthorized
      post api_video_comments_path(@sample), params: { body: "No" }
      assert_response :unauthorized
      post api_video_views_path(@sample)
      assert_response :unauthorized
      post "/rails/active_storage/direct_uploads", as: :json
      assert_response :forbidden
    end
  end

  test "tester can sign in upload play interact and remove only own uploads" do
    login(@tester, "invalid")
    assert_response :unauthorized
    login
    assert_response :success
    assert_equal @tester.id, response.parsed_body.fetch("id")
    assert_difference("Video.count", 1) do
      upload
      assert_response :created
    end
    video = @tester.videos.find_by!(title: "Tester upload")
    assert_equal "test", video.video.blob.service_name
    assert_equal file_fixture("viewtube-sample.webm").binread, video.video.download
    post api_video_likes_path(@sample), params: { like: { is_dislike: false } }
    assert_response :success
    post api_video_comments_path(@sample), params: { body: "Testing" }
    assert_response :created
    post api_video_views_path(@sample)
    assert_response :success
    delete api_video_path(@sample)
    assert_response :forbidden
    delete api_session_path
    assert_response :success
    get api_video_path(video)
    assert_response :success
    delete api_video_path(video)
    assert_response :unauthorized
    login
    assert_response :success
    assert_difference("Video.count", -1) do
      delete api_video_path(video)
      assert_response :success
    end
  end

  test "enforces actual file size and refuses a full demo account" do
    login
    assert_response :success
    Tempfile.create(["oversized", ".webm"]) do |file|
      file.binmode
      file.write(file_fixture("viewtube-sample.webm").binread)
      file.truncate(25.megabytes + 1)
      file.flush
      assert_no_difference(["Video.count", "ActiveStorage::Blob.count"]) do
        upload("Oversized", Rack::Test::UploadedFile.new(file.path, "video/webm", true))
        assert_response 422
        assert_includes response.body, "25 MB"
      end
    end
    DemoPolicy::MAX_UPLOADS.times do |index|
      @tester.videos.create!(title: "Existing #{index}", description: "Reserved slot")
    end
    assert_no_difference(["Video.count", "ActiveStorage::Blob.count"]) do
      upload
      assert_response 422
      assert_includes response.body, "20 uploads"
    end
  end

  test "limits repeated failed login attempts" do
    10.times do
      login(@tester, "invalid")
      assert_response :unauthorized
    end
    login
    assert_response :too_many_requests
  end
end
