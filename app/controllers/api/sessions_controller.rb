class Api::SessionsController < ApplicationController
  rate_limit to: 10, within: 1.minute, only: :create, store: DemoPolicy::RATE_LIMIT_STORE,
             if: -> { DemoPolicy.restricted? },
             with: -> { render json: ['Too many sign-in attempts. Try again shortly.'], status: :too_many_requests }

  def create
    credentials = params.expect(user: [:email, :password])
    @user = User.find_by_credentials(credentials[:email], credentials[:password])

    if @user && (!DemoPolicy.restricted? || DemoPolicy.tester?(@user))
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
