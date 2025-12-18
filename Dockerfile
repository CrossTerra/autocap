# Use nginx alpine image for a lightweight web server
FROM nginx:alpine

# Install curl for health checks
RUN apk add --no-cache curl

# Copy the HTML file to nginx's default directory
COPY index.html /usr/share/nginx/html/

# Copy the dist directory with all assets
COPY dist /usr/share/nginx/html/dist

# Expose port 80
EXPOSE 80

# nginx runs automatically when the container starts
CMD ["nginx", "-g", "daemon off;"]

