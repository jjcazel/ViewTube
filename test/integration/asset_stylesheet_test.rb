require 'test_helper'

class AssetStylesheetTest < ActionDispatch::IntegrationTest
  test 'application serves the flattened sidebar stylesheet' do
    get root_path
    assert_response :success

    stylesheet = css_select('link[rel="stylesheet"]').find { |link| link['href'].include?('/assets/application') }
    assert stylesheet, 'Expected the Rails application stylesheet'

    get stylesheet['href']
    assert_response :success
    assert_match(/\.side-bar-whole\s+\.side-bar-links/, response.body)
    assert_match(/\.modal-background\.modal-show\s+\.side-bar-whole\s+\.nav-top-left/, response.body)
  end
end
