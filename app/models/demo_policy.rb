# The public demo is a dedicated environment, not a general public upload service.
module DemoPolicy
  TESTER_EMAIL = "viewtube-tester@example.test".freeze
  SAMPLE_EMAIL = "viewtube-sample@example.test".freeze
  MAX_VIDEO_BYTES = 25.megabytes
  MAX_UPLOADS = 20
  RATE_LIMIT_STORE = ActiveSupport::Cache::MemoryStore.new(size: 1.megabyte)

  def self.restricted?
    ENV["VIEWTUBE_RESTRICTED_DEMO"] == "1"
  end

  def self.tester?(user)
    user&.email == TESTER_EMAIL
  end
end
