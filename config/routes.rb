Rails.application.routes.draw do
  # For details on the DSL available within this file, see http://guides.rubyonrails.org/routing.html
  root "static_pages#root"

  # Browser history routes for the React application. Only serve the shell for
  # known front-end GETs; API, assets, Active Storage and unknown paths keep
  # their own Rails routing and status codes.
  %w[signin login signup search upload].each do |route|
    get "/#{route}", to: "static_pages#root", format: false
  end
  get "/videos/:video_id", to: "static_pages#root", constraints: { video_id: /\d+/ }, format: false

  namespace :api, defaults: {format: :json} do
    resources :users, only: [:index, :show, :create] do
      resources :videos, only: [:index]
    end
    get '/identifier', to: 'users#identifier_valid?'


    resource :session, only: [:create, :destroy]

    resources :videos, only: [:index, :create, :show, :destroy] do
      resources :comments, only: [:create]
      resources :likes, only: [:create, :show]
      resources :views, only: [:create]
    end
    resources :comments, only: [:destroy]
  end

end
