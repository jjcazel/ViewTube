class ViewTubeMutationGuard
  SAFE_METHODS = %w[GET HEAD OPTIONS].freeze
  MAX_UPLOAD_REQUEST_BYTES = 105.megabytes

  def initialize(app)
    @app = app
  end

  def call(env)
    unless SAFE_METHODS.include?(env['REQUEST_METHOD'])
      if ENV['VIEWTUBE_READ_ONLY_DEMO'] == '1'
        return error(403, 'This public demo is read-only.')
      end
      # ViewTube accepts authenticated multipart uploads through its own API.
      # Disable unused direct upload routes that bypass that validation.
      if env['PATH_INFO'].start_with?('/rails/active_storage/')
        return error(403, 'Direct uploads are not supported.')
      end
      # Allow a small margin for multipart metadata, but reject oversized known
      # body lengths before Rails parses the request. The controller separately
      # enforces the actual file-size limit after parsing.
      restricted = ENV['VIEWTUBE_RESTRICTED_DEMO'] == '1'
      max_request = restricted ? 27.megabytes : MAX_UPLOAD_REQUEST_BYTES
      if env['REQUEST_METHOD'] == 'POST' && env['PATH_INFO'].match?(%r{\A/api/videos(?:\.json)?/?\z}) &&
         env['CONTENT_LENGTH'].to_i > max_request
        limit = restricted ? 25 : 100
        return error(413, "Choose a video no larger than #{limit} MB.")
      end
    end
    @app.call(env)
  end

  private

  def error(status, message)
    [status, { 'content-type' => 'application/json' }, [[message].to_json]]
  end
end

Rails.application.config.middleware.insert_before Rack::MethodOverride, ViewTubeMutationGuard
