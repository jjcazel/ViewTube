class Api::LikesController < ApplicationController
  def create
    return unless authorized_user?

    @video = Video.find(params[:video_id])
    value = params.expect(like: [:is_dislike])[:is_dislike]
    unless [true, false, 'true', 'false'].include?(value)
      return render json: ['Like or dislike must be true or false.'], status: 422
    end
    dislike = value == true || value == 'true'

    # Serialize changes to this video's reactions so repeated requests cannot
    # race between the lookup and insert.
    @video.with_lock do
      @like = @video.likes.find_by(creator: current_user)
      if @like.nil?
        @video.likes.create!(creator: current_user, is_dislike: dislike)
      elsif @like.is_dislike == dislike
        @like.destroy!
      else
        @like.update!(is_dislike: dislike)
      end
    end
    render 'api/videos/show'
  end

  def show
    return unless authorized_user?

    @like = Like.find_by!(id: params[:id], video_id: params[:video_id], creator: current_user)
    render :show
  end
end
