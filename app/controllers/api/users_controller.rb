class Api::UsersController < ApplicationController
  def index
    @users = User.all
  end

  def show
    @user = User.find(params[:id])
  end

  def create
    if DemoPolicy.restricted?
      return render json: ['Public registration is disabled in this demo.'], status: :forbidden
    end

    @user = User.new(user_params)
    if @user.save
      login!(@user)
      render :show
    else
      render json: @user.errors.full_messages, status: 422
    end
  end

  # Keep the original two-step sign-in, but don't reveal whether an account exists.
  def identifier_valid?
    identifier = params[:identifier]
    email = identifier[:identifier] if identifier.is_a?(ActionController::Parameters)
    render json: { identifier: email.is_a?(String) && email.bytesize <= 254 && User::VALID_EMAIL_REGEX.match?(email) }
  end

  private

  def user_params
    params.expect(user: [:first_name, :last_name, :password, :email, :image_url])
  end
end
