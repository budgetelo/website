# Checks every _data/i18n/<lang>.yml against en.yml: same keys, same list
# lengths, and the placeholders (%BASE%, %EN%) kept. Also checks that every
# language has all the pages English has.
# Run: bundle exec ruby tools/check-i18n.rb
require "yaml"

def shape(node, path = [], out = {})
  case node
  when Hash then node.each { |k, v| shape(v, path + [k.to_s], out) }
  when Array
    out[path.join(".") + "[]"] = node.size
    node.each_with_index { |v, i| shape(v, path + [i.to_s], out) }
  else out[path.join(".")] = node.to_s.scan(/%[A-Z]+%/).sort
  end
  out
end

def legal_shape(html)
  %w[<section <h2> <h3> <li> <ol> <ul> href=].to_h { |tag| [tag, html.scan(tag).size] }
end

root = File.expand_path("..", __dir__)
langs = YAML.load_file(File.join(root, "_data/languages.yml")).map { |l| l["code"] }
en = shape(YAML.load_file(File.join(root, "_data/i18n/en.yml")))
pages = %w[index faq privacy terms 404]
errors = []
langs.each do |code|
  file = File.join(root, "_data/i18n/#{code}.yml")
  next errors << "#{code}: no _data/i18n/#{code}.yml" unless File.exist?(file)
  other = shape(YAML.load_file(file))
  (en.keys - other.keys).each { |k| errors << "#{code}: missing #{k}" }
  (other.keys - en.keys).each { |k| errors << "#{code}: extra #{k}" }
  (en.keys & other.keys).each do |k|
    errors << "#{code}: #{k} is #{other[k].inspect}, English has #{en[k].inspect}" if en[k] != other[k]
  end
  next if code == "en"
  pages.each do |p|
    errors << "#{code}: no #{code}/#{p}.html" unless File.exist?(File.join(root, code, "#{p}.html"))
  end
  # A translated legal page must keep the English structure: the same
  # sections, headings, list items and links.
  %w[privacy terms].each do |p|
    file = File.join(root, code, "#{p}.html")
    next unless File.exist?(file)
    mine = legal_shape(File.read(file))
    english = legal_shape(File.read(File.join(root, "#{p}.html")))
    mine.each do |tag, n|
      errors << "#{code}/#{p}.html: #{n} #{tag}, English has #{english[tag]}" if n != english[tag]
    end
  end
end
if errors.empty?
  puts "i18n OK: #{langs.join(', ')}"
else
  puts errors
  exit 1
end
