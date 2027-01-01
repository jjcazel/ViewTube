require 'test_helper'

class MutationGuardTest < ActiveSupport::TestCase
  test 'oversized known request bodies are rejected before downstream handling' do
    guard = ViewTubeMutationGuard.new(->(_env) { flunk 'Downstream app ran' })
    env = Rack::MockRequest.env_for('/api/videos.json', method: 'POST')
    env['CONTENT_LENGTH'] = (106.megabytes).to_s
    status, headers, _body = guard.call(env)
    assert_equal 413, status
    assert_equal 'application/json', headers['content-type']
  end

  test 'unused unauthenticated direct upload endpoint is blocked in interactive mode' do
    guard = ViewTubeMutationGuard.new(->(_env) { flunk 'Downstream app ran' })
    env = Rack::MockRequest.env_for('/rails/active_storage/direct_uploads', method: 'POST')
    status, = guard.call(env)
    assert_equal 403, status
  end
end
