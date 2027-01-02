class Api::ViewsController < ApplicationController
  def create
    return unless !DemoPolicy.restricted? || authorized_user?

    @video = Video.find(params[:video_id])
    return render json: ['Video not found.'], status: :not_found unless @video.video.attached?

    # Anonymous viewers may watch without creating a database record.
    if logged_in?
      @video.with_lock do
        view = @video.views.find_or_initialize_by(user: current_user)
        view.new_record? ? view.save! : view.touch
      end
    end

    render 'api/videos/show'
  end
end
