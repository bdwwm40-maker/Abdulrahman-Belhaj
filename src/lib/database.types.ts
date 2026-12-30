
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "ai_conversations": {
                  Row: {
                    "course_id": string | null,"created_at": string,"id": string,"mode": string,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id"?: string | null,"created_at"?: string,"id"?: string,"mode"?: string,"title"?: string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "course_id"?: string | null,"created_at"?: string,"id"?: string,"mode"?: string,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_conversations_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_conversations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_conversations_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"ai_messages": {
                  Row: {
                    "content": string,"conversation_id": string,"created_at": string,"error": string | null,"grounded": boolean | null,"id": string,"input_tokens": number | null,"latency_ms": number | null,"model": string | null,"output_tokens": number | null,"provider": string | null,"role": string,"sources": NonNullable<Json>,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "content"?: string,"conversation_id": string,"created_at"?: string,"error"?: string | null,"grounded"?: boolean | null,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string | null,"output_tokens"?: number | null,"provider"?: string | null,"role": string,"sources"?: NonNullable<Json>,"user_id": string
                  }
                  Update: {
                    "content"?: string,"conversation_id"?: string,"created_at"?: string,"error"?: string | null,"grounded"?: boolean | null,"id"?: string,"input_tokens"?: number | null,"latency_ms"?: number | null,"model"?: string | null,"output_tokens"?: number | null,"provider"?: string | null,"role"?: string,"sources"?: NonNullable<Json>,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "ai_messages_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "ai_messages_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"announcements": {
                  Row: {
                    "audience": string,"author_display": string | null,"author_id": string | null,"body": string,"course_id": string | null,"created_at": string,"department_id": string | null,"expires_at": string | null,"id": string,"is_pinned": boolean,"published_at": string,"title": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "audience"?: string,"author_display"?: string | null,"author_id"?: string | null,"body"?: string,"course_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"expires_at"?: string | null,"id"?: string,"is_pinned"?: boolean,"published_at"?: string,"title": string,"updated_at"?: string
                  }
                  Update: {
                    "audience"?: string,"author_display"?: string | null,"author_id"?: string | null,"body"?: string,"course_id"?: string | null,"created_at"?: string,"department_id"?: string | null,"expires_at"?: string | null,"id"?: string,"is_pinned"?: boolean,"published_at"?: string,"title"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "announcements_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "announcements_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"app_settings": {
                  Row: {
                    "description": string | null,"key": string,"updated_at": string,"updated_by": string | null,"value": NonNullable<Json>
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"key": string,"updated_at"?: string,"updated_by"?: string | null,"value": NonNullable<Json>
                  }
                  Update: {
                    "description"?: string | null,"key"?: string,"updated_at"?: string,"updated_by"?: string | null,"value"?: NonNullable<Json>
                  }
                  Relationships: [
                    {
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "app_settings_updated_by_fkey"
      columns: ["updated_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"articles": {
                  Row: {
                    "author_display": string | null,"author_id": string | null,"body": string,"category": Database["public"]['Enums']["article_category"],"cover_path": string | null,"created_at": string,"excerpt": string | null,"id": string,"language": string,"published_at": string | null,"references_text": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"search_vector": unknown,"slug": string,"status": Database["public"]['Enums']["content_status"],"submitted_at": string | null,"tags": (string)[],"title": string,"updated_at": string,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "author_display"?: string | null,"author_id"?: string | null,"body"?: string,"category"?: Database["public"]['Enums']["article_category"],"cover_path"?: string | null,"created_at"?: string,"excerpt"?: string | null,"id"?: string,"language"?: string,"published_at"?: string | null,"references_text"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"slug": string,"status"?: Database["public"]['Enums']["content_status"],"submitted_at"?: string | null,"tags"?: (string)[],"title": string,"updated_at"?: string,"view_count"?: number
                  }
                  Update: {
                    "author_display"?: string | null,"author_id"?: string | null,"body"?: string,"category"?: Database["public"]['Enums']["article_category"],"cover_path"?: string | null,"created_at"?: string,"excerpt"?: string | null,"id"?: string,"language"?: string,"published_at"?: string | null,"references_text"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"slug"?: string,"status"?: Database["public"]['Enums']["content_status"],"submitted_at"?: string | null,"tags"?: (string)[],"title"?: string,"updated_at"?: string,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "articles_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_author_id_fkey"
      columns: ["author_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "articles_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_logs": {
                  Row: {
                    "action": string,"actor_id": string | null,"created_at": string,"entity_id": string | null,"entity_type": string | null,"id": number,"ip": string | null,"metadata": NonNullable<Json>,"summary": string | null,"user_agent": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"ip"?: string | null,"metadata"?: NonNullable<Json>,"summary"?: string | null,"user_agent"?: string | null
                  }
                  Update: {
                    "action"?: string,"actor_id"?: string | null,"created_at"?: string,"entity_id"?: string | null,"entity_type"?: string | null,"id"?: never,"ip"?: string | null,"metadata"?: NonNullable<Json>,"summary"?: string | null,"user_agent"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "audit_logs_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"categories": {
                  Row: {
                    "color": string,"created_at": string,"description_ar": string | null,"icon": string,"id": string,"name_ar": string,"name_en": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"description_ar"?: string | null,"icon"?: string,"id"?: string,"name_ar": string,"name_en": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"description_ar"?: string | null,"icon"?: string,"id"?: string,"name_ar"?: string,"name_en"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"course_references": {
                  Row: {
                    "course_id": string,"created_at": string,"is_required": boolean,"resource_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"is_required"?: boolean,"resource_id": string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"is_required"?: boolean,"resource_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "course_references_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "course_references_resource_id_fkey"
      columns: ["resource_id"]
isOneToOne: false
      referencedRelation: "resources"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "academic_year": number,"code": string,"created_at": string,"credit_hours": number | null,"department_id": string,"description_ar": string | null,"description_en": string | null,"id": string,"instructor_id": string | null,"instructor_name": string | null,"is_active": boolean,"name_ar": string,"name_en": string,"program_id": string | null,"search_vector": unknown,"semester": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_year": number,"code": string,"created_at"?: string,"credit_hours"?: number | null,"department_id": string,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"instructor_id"?: string | null,"instructor_name"?: string | null,"is_active"?: boolean,"name_ar": string,"name_en": string,"program_id"?: string | null,"search_vector"?: unknown,"semester": number,"updated_at"?: string
                  }
                  Update: {
                    "academic_year"?: number,"code"?: string,"created_at"?: string,"credit_hours"?: number | null,"department_id"?: string,"description_ar"?: string | null,"description_en"?: string | null,"id"?: string,"instructor_id"?: string | null,"instructor_name"?: string | null,"is_active"?: boolean,"name_ar"?: string,"name_en"?: string,"program_id"?: string | null,"search_vector"?: unknown,"semester"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "courses_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_instructor_id_fkey"
      columns: ["instructor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_instructor_id_fkey"
      columns: ["instructor_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "courses_program_id_fkey"
      columns: ["program_id"]
isOneToOne: false
      referencedRelation: "programs"
      referencedColumns: ["id"]
    }
                  ]
                },"departments": {
                  Row: {
                    "color": string,"created_at": string,"description_ar": string | null,"description_en": string | null,"head_name": string | null,"icon": string,"id": string,"name_ar": string,"name_en": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "color"?: string,"created_at"?: string,"description_ar"?: string | null,"description_en"?: string | null,"head_name"?: string | null,"icon"?: string,"id"?: string,"name_ar": string,"name_en": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "color"?: string,"created_at"?: string,"description_ar"?: string | null,"description_en"?: string | null,"head_name"?: string | null,"icon"?: string,"id"?: string,"name_ar"?: string,"name_en"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"document_chunks": {
                  Row: {
                    "chunk_index": number,"content": string,"created_at": string,"document_id": string,"embedding": string | null,"fts": unknown,"id": number,"page_number": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "chunk_index": number,"content": string,"created_at"?: string,"document_id": string,"embedding"?: string | null,"fts"?: never,"id"?: never,"page_number"?: number | null
                  }
                  Update: {
                    "chunk_index"?: number,"content"?: string,"created_at"?: string,"document_id"?: string,"embedding"?: string | null,"fts"?: never,"id"?: never,"page_number"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "document_chunks_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    }
                  ]
                },"documents": {
                  Row: {
                    "bucket": string,"chunk_count": number,"conversation_id": string | null,"created_at": string,"embedded": boolean,"file_ext": string,"file_name": string,"id": string,"index_error": string | null,"index_status": Database["public"]['Enums']["index_status"],"indexed_at": string | null,"mime_type": string,"owner_id": string | null,"page_count": number | null,"scope": string,"sha256": string | null,"size_bytes": number,"storage_path": string
                  }
                  ComputedFields: never
                  Insert: {
                    "bucket": string,"chunk_count"?: number,"conversation_id"?: string | null,"created_at"?: string,"embedded"?: boolean,"file_ext": string,"file_name": string,"id"?: string,"index_error"?: string | null,"index_status"?: Database["public"]['Enums']["index_status"],"indexed_at"?: string | null,"mime_type": string,"owner_id"?: string | null,"page_count"?: number | null,"scope"?: string,"sha256"?: string | null,"size_bytes": number,"storage_path": string
                  }
                  Update: {
                    "bucket"?: string,"chunk_count"?: number,"conversation_id"?: string | null,"created_at"?: string,"embedded"?: boolean,"file_ext"?: string,"file_name"?: string,"id"?: string,"index_error"?: string | null,"index_status"?: Database["public"]['Enums']["index_status"],"indexed_at"?: string | null,"mime_type"?: string,"owner_id"?: string | null,"page_count"?: number | null,"scope"?: string,"sha256"?: string | null,"size_bytes"?: number,"storage_path"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "documents_conversation_id_fkey"
      columns: ["conversation_id"]
isOneToOne: false
      referencedRelation: "ai_conversations"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "documents_owner_id_fkey"
      columns: ["owner_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"favorites": {
                  Row: {
                    "created_at": string,"item_id": string,"item_type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"item_id": string,"item_type": string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"item_id"?: string,"item_type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "favorites_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"materials": {
                  Row: {
                    "allow_download": boolean,"course_id": string,"created_at": string,"description": string | null,"document_id": string | null,"download_count": number,"external_url": string | null,"id": string,"material_type": Database["public"]['Enums']["material_type"],"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"search_vector": unknown,"sort_order": number,"status": Database["public"]['Enums']["content_status"],"title": string,"updated_at": string,"uploaded_by": string | null,"view_count": number,"visibility": string,"week_number": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "allow_download"?: boolean,"course_id": string,"created_at"?: string,"description"?: string | null,"document_id"?: string | null,"download_count"?: number,"external_url"?: string | null,"id"?: string,"material_type"?: Database["public"]['Enums']["material_type"],"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"title": string,"updated_at"?: string,"uploaded_by"?: string | null,"view_count"?: number,"visibility"?: string,"week_number"?: number | null
                  }
                  Update: {
                    "allow_download"?: boolean,"course_id"?: string,"created_at"?: string,"description"?: string | null,"document_id"?: string | null,"download_count"?: number,"external_url"?: string | null,"id"?: string,"material_type"?: Database["public"]['Enums']["material_type"],"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"sort_order"?: number,"status"?: Database["public"]['Enums']["content_status"],"title"?: string,"updated_at"?: string,"uploaded_by"?: string | null,"view_count"?: number,"visibility"?: string,"week_number"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "materials_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "materials_uploaded_by_fkey"
      columns: ["uploaded_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"profiles": {
                  Row: {
                    "academic_title": string | null,"academic_year": number | null,"avatar_url": string | null,"bio": string | null,"created_at": string,"department_id": string | null,"email": string | null,"full_name": string,"id": string,"is_active": boolean,"last_seen_at": string | null,"locale": string,"role": Database["public"]['Enums']["user_role"],"student_number": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "academic_title"?: string | null,"academic_year"?: number | null,"avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"department_id"?: string | null,"email"?: string | null,"full_name"?: string,"id": string,"is_active"?: boolean,"last_seen_at"?: string | null,"locale"?: string,"role"?: Database["public"]['Enums']["user_role"],"student_number"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "academic_title"?: string | null,"academic_year"?: number | null,"avatar_url"?: string | null,"bio"?: string | null,"created_at"?: string,"department_id"?: string | null,"email"?: string | null,"full_name"?: string,"id"?: string,"is_active"?: boolean,"last_seen_at"?: string | null,"locale"?: string,"role"?: Database["public"]['Enums']["user_role"],"student_number"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "profiles_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"programs": {
                  Row: {
                    "created_at": string,"degree": string,"department_id": string,"description_ar": string | null,"description_en": string | null,"duration_years": number,"id": string,"name_ar": string,"name_en": string,"slug": string,"sort_order": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"degree"?: string,"department_id": string,"description_ar"?: string | null,"description_en"?: string | null,"duration_years"?: number,"id"?: string,"name_ar": string,"name_en": string,"slug": string,"sort_order"?: number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"degree"?: string,"department_id"?: string,"description_ar"?: string | null,"description_en"?: string | null,"duration_years"?: number,"id"?: string,"name_ar"?: string,"name_en"?: string,"slug"?: string,"sort_order"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "programs_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                },"recent_views": {
                  Row: {
                    "item_id": string,"item_type": string,"user_id": string,"viewed_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "item_id": string,"item_type": string,"user_id": string,"viewed_at"?: string
                  }
                  Update: {
                    "item_id"?: string,"item_type"?: string,"user_id"?: string,"viewed_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "recent_views_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "recent_views_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"resources": {
                  Row: {
                    "access_level": Database["public"]['Enums']["access_level"],"authors": (string)[],"category_id": string | null,"copyright_holder": string | null,"copyright_notes": string | null,"cover_path": string | null,"created_at": string,"department_id": string | null,"description": string | null,"document_id": string | null,"doi": string | null,"download_count": number,"edition": string | null,"external_url": string | null,"id": string,"is_featured": boolean,"isbn": string | null,"keywords": (string)[],"kind": Database["public"]['Enums']["resource_kind"],"language": string,"license": string | null,"page_count": number | null,"publication_year": number | null,"publisher": string | null,"review_note": string | null,"reviewed_at": string | null,"reviewed_by": string | null,"search_vector": unknown,"status": Database["public"]['Enums']["content_status"],"submitted_by": string | null,"subtitle": string | null,"title": string,"title_en": string | null,"updated_at": string,"view_count": number
                  }
                  ComputedFields: never
                  Insert: {
                    "access_level"?: Database["public"]['Enums']["access_level"],"authors"?: (string)[],"category_id"?: string | null,"copyright_holder"?: string | null,"copyright_notes"?: string | null,"cover_path"?: string | null,"created_at"?: string,"department_id"?: string | null,"description"?: string | null,"document_id"?: string | null,"doi"?: string | null,"download_count"?: number,"edition"?: string | null,"external_url"?: string | null,"id"?: string,"is_featured"?: boolean,"isbn"?: string | null,"keywords"?: (string)[],"kind"?: Database["public"]['Enums']["resource_kind"],"language"?: string,"license"?: string | null,"page_count"?: number | null,"publication_year"?: number | null,"publisher"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"status"?: Database["public"]['Enums']["content_status"],"submitted_by"?: string | null,"subtitle"?: string | null,"title": string,"title_en"?: string | null,"updated_at"?: string,"view_count"?: number
                  }
                  Update: {
                    "access_level"?: Database["public"]['Enums']["access_level"],"authors"?: (string)[],"category_id"?: string | null,"copyright_holder"?: string | null,"copyright_notes"?: string | null,"cover_path"?: string | null,"created_at"?: string,"department_id"?: string | null,"description"?: string | null,"document_id"?: string | null,"doi"?: string | null,"download_count"?: number,"edition"?: string | null,"external_url"?: string | null,"id"?: string,"is_featured"?: boolean,"isbn"?: string | null,"keywords"?: (string)[],"kind"?: Database["public"]['Enums']["resource_kind"],"language"?: string,"license"?: string | null,"page_count"?: number | null,"publication_year"?: number | null,"publisher"?: string | null,"review_note"?: string | null,"reviewed_at"?: string | null,"reviewed_by"?: string | null,"search_vector"?: unknown,"status"?: Database["public"]['Enums']["content_status"],"submitted_by"?: string | null,"subtitle"?: string | null,"title"?: string,"title_en"?: string | null,"updated_at"?: string,"view_count"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "resources_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_document_id_fkey"
      columns: ["document_id"]
isOneToOne: false
      referencedRelation: "documents"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_reviewed_by_fkey"
      columns: ["reviewed_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "resources_submitted_by_fkey"
      columns: ["submitted_by"]
isOneToOne: false
      referencedRelation: "public_profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "public_profiles": {
                  Row: {
                    "academic_title": string | null,"avatar_url": string | null,"department_id": string | null,"full_name": string,"id": string,"role": Database["public"]['Enums']["user_role"]
                  }
                  ComputedFields: never
                  Insert: {
                           "academic_title"?: string | null,"avatar_url"?: string | null,"department_id"?: string | null,"full_name"?: string | null,"id"?: string | null,"role"?: Database["public"]['Enums']["user_role"] | null
                         }
                        Update: {
                           "academic_title"?: string | null,"avatar_url"?: string | null,"department_id"?: string | null,"full_name"?: string | null,"id"?: string | null,"role"?: Database["public"]['Enums']["user_role"] | null
                         }
                        Relationships: [
                    {
      foreignKeyName: "profiles_department_id_fkey"
      columns: ["department_id"]
isOneToOne: false
      referencedRelation: "departments"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"ai_usage_daily":
{ Args: { "p_days"?: number }; Returns: {
              "day": string,"errors": number,"grounded": number,"input_tokens": number,"output_tokens": number,"questions": number,"users": number
            }[]
                           },
"ai_usage_recent":
{ Args: { "p_limit"?: number }; Returns: {
              "conversation_id": string,"created_at": string,"error": string,"grounded": boolean,"input_tokens": number,"latency_ms": number,"model": string,"output_tokens": number,"provider": string,"source_count": number,"user_id": string,"user_name": string,"user_role": Database["public"]['Enums']["user_role"]
            }[]
                           },
"ar_is_stopword":
{ Args: { "w": string }; Returns: boolean
                           },
"ar_stem_text":
{ Args: { "t": string }; Returns: string
                           },
"ar_stem_word":
{ Args: { "w": string }; Returns: string
                           },
"ar_tsvector":
{ Args: { "t": string }; Returns: unknown
                           },
"auth_role":
{ Args: Record<PropertyKey, never>; Returns: Database["public"]['Enums']["user_role"]
                           },
"build_tsquery":
{ Args: { "mode"?: string,"q": string }; Returns: unknown
                           },
"document_access":
{ Args: { "p_document_id": string }; Returns: {
              "bucket": string,"can_download": boolean,"can_read": boolean,"file_name": string,"index_status": Database["public"]['Enums']["index_status"],"mime_type": string,"page_count": number,"source_id": string,"source_type": string,"storage_path": string,"title": string
            }[]
                           },
"increment_download":
{ Args: { "p_source_id": string,"p_source_type": string }; Returns: undefined
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_counter_update":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_editor":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"match_chunks":
{ Args: { "match_count"?: number,"p_conversation_id"?: string,"p_course_id"?: string,"p_document_ids"?: (string)[],"query_embedding"?: string,"query_text": string }; Returns: {
              "chunk_id": number,"content": string,"course_id": string,"document_id": string,"keyword_rank": number,"page_number": number,"score": number,"similarity": number,"source_id": string,"source_title": string,"source_type": string
            }[]
                           },
"normalize_ar":
{ Args: { "t": string }; Returns: string
                           },
"platform_stats":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"readable_documents":
{ Args: { "p_approved_only"?: boolean }; Returns: {
              "course_id": string,"department_id": string,"document_id": string,"source_id": string,"source_title": string,"source_type": string
            }[]
                           },
"search_articles":
{ Args: { "p_category"?: Database["public"]['Enums']["article_category"],"p_limit"?: number,"p_offset"?: number,"q"?: string }; Returns: {
              "author_display": string,"author_id": string,"category": Database["public"]['Enums']["article_category"],"cover_path": string,"excerpt": string,"id": string,"published_at": string,"score": number,"slug": string,"tags": (string)[],"title": string,"total_count": number,"view_count": number
            }[]
                           },
"search_courses":
{ Args: { "p_department"?: string,"p_limit"?: number,"p_offset"?: number,"p_program"?: string,"p_semester"?: number,"p_year"?: number,"q"?: string }; Returns: {
              "academic_year": number,"code": string,"credit_hours": number,"department_id": string,"description_ar": string,"description_en": string,"id": string,"instructor_name": string,"name_ar": string,"name_en": string,"program_id": string,"score": number,"semester": number,"total_count": number
            }[]
                           },
"search_document_pages":
{ Args: { "p_document_id": string,"p_limit"?: number,"q": string }; Returns: {
              "content": string,"page_number": number,"score": number
            }[]
                           },
"search_fulltext":
{ Args: { "p_course"?: string,"p_department"?: string,"p_limit"?: number,"p_offset"?: number,"q": string }; Returns: {
              "content": string,"course_id": string,"document_id": string,"hits": number,"page_number": number,"score": number,"source_id": string,"source_title": string,"source_type": string,"total_count": number
            }[]
                           },
"search_resources":
{ Args: { "p_category"?: string,"p_department"?: string,"p_has_file"?: boolean,"p_kind"?: Database["public"]['Enums']["resource_kind"],"p_language"?: string,"p_limit"?: number,"p_match"?: string,"p_offset"?: number,"p_sort"?: string,"p_year_from"?: number,"p_year_to"?: number,"q"?: string }; Returns: {
              "access_level": Database["public"]['Enums']["access_level"],"authors": (string)[],"category_id": string,"cover_path": string,"created_at": string,"department_id": string,"description": string,"external_url": string,"has_file": boolean,"id": string,"is_featured": boolean,"kind": Database["public"]['Enums']["resource_kind"],"language": string,"publication_year": number,"score": number,"title": string,"title_en": string,"total_count": number,"view_count": number
            }[]
                           },
"setting_bool":
{ Args: { "p_default": boolean,"p_key": string }; Returns: boolean
                           },
"track_view":
{ Args: { "p_item_id": string,"p_item_type": string }; Returns: undefined
                           }
          }
          Enums: {
            "access_level": "public_download"|"read_online"|"staff_only"|"external"|"catalog_only","article_category": "awareness"|"scientific"|"summary"|"research"|"news"|"student"|"announcement","content_status": "draft"|"pending"|"approved"|"rejected"|"archived","index_status": "pending"|"processing"|"ready"|"failed"|"unsupported","material_type": "lecture"|"slides"|"document"|"reference"|"exam"|"practice"|"syllabus"|"other","resource_kind": "book"|"reference"|"research_paper"|"graduation_project"|"guideline"|"clinical_resource"|"journal"|"other","user_role": "student"|"professor"|"librarian"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "access_level": ["public_download", "read_online", "staff_only", "external", "catalog_only"],"article_category": ["awareness", "scientific", "summary", "research", "news", "student", "announcement"],"content_status": ["draft", "pending", "approved", "rejected", "archived"],"index_status": ["pending", "processing", "ready", "failed", "unsupported"],"material_type": ["lecture", "slides", "document", "reference", "exam", "practice", "syllabus", "other"],"resource_kind": ["book", "reference", "research_paper", "graduation_project", "guideline", "clinical_resource", "journal", "other"],"user_role": ["student", "professor", "librarian", "admin"]
          }
        }
} as const
