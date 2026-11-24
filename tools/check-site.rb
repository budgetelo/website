# Checks the built site (_site): every internal link and asset resolves to a
# file, every #fragment exists on its target page, and no page has unclosed
# or mismatched tags. Run after `bundle exec jekyll build`:
#   bundle exec ruby tools/check-site.rb
require "nokogiri"
require "uri"

SITE = File.expand_path("../_site", __dir__)
VOID = %w[area base br col embed hr img input link meta source track wbr path circle rect line polyline polygon].freeze

def file_for(path)
  path = URI.decode_www_form_component(path)
  candidates = path.end_with?("/") ? ["#{path}index.html"] : [path, "#{path}.html", "#{path}/index.html"]
  candidates.map { |c| File.join(SITE, c) }.find { |f| File.file?(f) }
end

errors = []
pages = Dir.glob("#{SITE}/**/*.html")
ids = {}
pages.each { |f| ids[f] = Nokogiri::HTML(File.read(f)).css("[id]").map { |n| n["id"] } }

pages.each do |file|
  rel = file.delete_prefix(SITE)
  html = File.read(file)
  url = rel.sub(/index\.html\z/, "").sub(/\.html\z/, "")
  doc = Nokogiri::HTML(html)
  doc.css("a[href], link[href], img[src], script[src]").each do |n|
    ref = n["href"] || n["src"]
    next if ref.match?(/\A(https?:|mailto:|data:)/)
    target_path, fragment = ref.split("#", 2)
    target = target_path.to_s.empty? ? file : file_for(URI.join("https://x#{url}", target_path).path)
    if target.nil?
      errors << "#{rel}: broken link #{ref}"
    elsif fragment && !fragment.empty? && !ids[target]&.include?(fragment)
      errors << "#{rel}: #{ref} — no ##{fragment} on the target page"
    end
  end
  # tag balance
  stack = []
  html.scan(%r{<(/?)([a-zA-Z][a-zA-Z0-9-]*)([^>]*?)(/?)>}) do |close, tag, _attrs, self_close|
    tag = tag.downcase
    next if VOID.include?(tag) || self_close == "/"
    if close.empty?
      stack << tag
    elsif stack.last == tag
      stack.pop
    else
      errors << "#{rel}: </#{tag}> closes <#{stack.last}>"
      break
    end
  end
  errors << "#{rel}: unclosed #{stack.last(3).join(', ')}" unless stack.empty? || errors.last&.start_with?(rel)
end

if errors.empty?
  puts "site OK: #{pages.size} pages"
else
  puts errors.uniq
  exit 1
end
