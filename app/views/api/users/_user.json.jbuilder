json.extract! user, :first_name, :last_name, :id, :image_url
json.email user.email if current_user && current_user.id == user.id
