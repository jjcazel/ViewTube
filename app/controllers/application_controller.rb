class ApplicationController < ActionController::Base
  protect_from_forgery with: :exception

  rescue_from ActionController::InvalidAuthenticityToken do
    render json: ['Your session expired. Refresh the page and try again.'], status: 422
  end
  rescue_from ActionController::ParameterMissing do
    render json: ['Required parameters are missing or invalid.'], status: :bad_request
  end
  rescue_from ActiveRecord::RecordNotFound do
    render json: ['Resource not found.'], status: :not_found
  end

  helper_method :current_user, :logged_in?

  private

  def current_user
    return @current_user if defined?(@current_user)

    @current_user = if session[:session_token].present?
      user = User.find_by(session_token: session[:session_token])
      user if !DemoPolicy.restricted? || DemoPolicy.tester?(user)
    end
  end

  def login!(user)
    session[:session_token] = user.reset_session_token!
    @current_user = user
  end

  def logout!
    current_user&.reset_session_token!
    session.delete(:session_token)
    @current_user = nil
  end

  def logged_in?
    !!current_user
  end

  def authorized_user?(owner_id = nil)
    unless logged_in?
      render json: ['Requires user to be logged in.'], status: :unauthorized
      return false
    end

    if owner_id && current_user.id != owner_id
      render json: ['Access denied.'], status: :forbidden
      return false
    end

    true
  end
end
