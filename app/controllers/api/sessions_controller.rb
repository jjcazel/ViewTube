class Api::SessionsController < ApplicationController
  def create
    credentials = params.expect(user: [:email, :password])
    @user = User.find_by_credentials(credentials[:email], credentials[:password])

    if @user
      login!(@user)
      render :show
    else
      render json: ['Email or password is incorrect.'], status: :unauthorized
    end
  end

  def destroy
    logout!
    render json: {}
  end
end
